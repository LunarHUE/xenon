import type { NativeBooleanAttributes } from '../internal/host'
import { booleanAttribute, setRef } from '../internal/host'
import type { TabsOptions, TabsResult } from '@xenon-ui/core'
import type { AnyPart, CompositeDirection } from '@xenon-ui/core'
import { tabs } from '@xenon-ui/core'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  isHydrating,
  omit,
  onSettled,
  untrack,
} from 'solid-js'

import { serverAssociations } from '../field/server-associations'
import type { Association } from '../field/server-associations'
import { TabsContext } from './context'
import type { TabEntry, TabsContextValue } from './context'
import { TabsList, TabsPanel, TabsTab } from './parts'
import { createOrderObserver } from '../internal/order-observer'
import { createOrderedRegistry } from '../internal/ordered-registry'
import { spread } from '../spread'

/** Library-owned selection and navigation policy for a Tabs root. */
interface Own extends Pick<
  TabsOptions<string>,
  'value' | 'onValueChange' | 'activationMode' | 'orientation' | 'loop'
> {
  /** Controlled selection when defined. Unknown client values normalize to the first enabled tab, then the first tab. */
  value?: TabsOptions<string>['value']
  /** Initial uncontrolled selection, read once; omission lets the core choose the first enabled tab. */
  defaultValue?: TabsOptions<string>['value']
  /** Synchronously reports a different selection after updating uncontrolled state. Initialization is silent; controlled callers must supply the next value. */
  onValueChange?: TabsOptions<string>['onValueChange']
  /** Explicit horizontal arrow direction; omission samples the nearest dir attribute after settling, starting at ltr. */
  dir?: TabsOptions<string>['direction']
  /** Disable all tab buttons and exclude them from keyboard destinations. Defaults to false. */
  disabled?: boolean
  /** Receives the root host, used for ambient direction lookup; custom hosts must forward it. */
  ref?: unknown
}

/** Polymorphic root props with controlled/uncontrolled selection and navigation settings. */
export type TabsProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof Own, 'ref'> | 'as'
> &
  NativeBooleanAttributes<Omit<Own, 'ref'>> & {
    /** Root host or forwarding component, defaulting to div. */
    as?: T
  }

/** Attributes that follow the selection, which the server knows only once every tab has registered. */
const TAB_SELECTION = ['tabindex', 'aria-selected', 'data-state', 'data-selected'] as const
const PANEL_SELECTION = ['tabindex', 'hidden', 'data-state', 'data-selected'] as const

/** Tab shown for a selection that is unset or names no tab. */
interface Fallback {
  selection: string | undefined
  entry: TabEntry
  /** Value at the time, since a renamed entry keeps its identity. */
  value: string
}
const sameFallback = (a: Fallback | undefined, b: Fallback | undefined) =>
  a?.entry === b?.entry && a?.value === b?.value && a?.selection === b?.selection

/** Indexes entries by value, retaining the first match. */
function byFirstValue(entries: readonly TabEntry[]): ReadonlyMap<string, TabEntry> {
  const index = new Map<string, TabEntry>()
  for (const entry of entries) if (!index.has(entry.value)) index.set(entry.value, entry)
  return index
}

/**
 * Owns tab registrations, paired IDs, selection, and the separately focused value.
 *
 * @remarks
 * Controlled mode is checked whenever value is read. Navigation schedules DOM
 * focus after settling; leaving the list clears the focused value so the selected
 * tab regains the tab stop. Moving mounted tabs changes neither the selected tab nor
 * the focused one, and keys follow the new order at once. Ambient direction is sampled
 * after settling without observing later ancestor changes. Author root attributes
 * override core hooks.
 * Server reads rebuild from registrations collected so far, and the root resolves
 * the selection once its own children have registered. Tabs that stream later keep
 * that selection, so served markup never selects two. Generated tab/panel
 * IDs share a stable per-value ordinal. An explicit ID that the server learns after
 * serializing the generated one replaces it in aria-controls and aria-labelledby when
 * the root finishes.
 */
function TabsRoot<T extends ValidComponent = 'div'>(props: TabsProps<T>): JSX.Element {
  const own = props as Own & { as?: ValidComponent }
  const rest = omit(
    props as Record<string, unknown>,
    'as',
    'value',
    'defaultValue',
    'onValueChange',
    'activationMode',
    'orientation',
    'dir',
    'loop',
    'disabled',
    'ref',
    'children'
  )

  const registry = createOrderedRegistry<TabEntry>((entry) => entry.el)
  const [root, setRoot] = createSignal<HTMLElement | undefined>(undefined, { ownedWrite: true })
  const [focused, setFocused] = createSignal<string>()
  const [internal, setInternal] = createSignal(untrack(() => own.defaultValue))
  const [ambient, setAmbient] = createSignal<CompositeDirection>('ltr')
  const [panelIds, setPanelIds] = createSignal<Record<string, string>>({})
  const serverIds: Record<string, string> = {}
  const [focusable, setFocusable] = createSignal<Record<string, boolean>>({})

  const base = createUniqueId()
  const ordinals = new Map<string, number>()
  /** Assigns an ordinal once per encountered value and retains it until root disposal. */
  const ordinalOf = (value: string) => {
    let ordinal = ordinals.get(value)
    if (ordinal === undefined) {
      ordinal = ordinals.size
      ordinals.set(value, ordinal)
    }
    return ordinal
  }
  const generatedId = (part: 'tab' | 'panel', value: string) =>
    `${base}-${part}-${ordinalOf(value)}`
  /** Uses an author ID before the generated one. The server keeps those of tabs that streamed. */
  const idFor = (part: 'tab' | 'panel', value: string) => {
    const authored = isServer
      ? serverIds[`${part}:${value}`]
      : part === 'tab'
        ? entryOf(value)?.id
        : panelIds()[value]
    return authored ?? generatedId(part, value)
  }

  const orientation = () => own.orientation ?? 'horizontal'
  const direction = () => own.dir ?? ambient()
  const disabled = () => booleanAttribute(own.disabled)
  const controlled = () => own.value !== undefined
  /** Selection the server settled on for its markup, set once the root's tabs have registered. */
  let served: string | undefined
  const current = () => served ?? own.value ?? internal()

  // Until a first tab hydrates, keep showing the panel the server chose without any tab.
  let awaitingTabs = isHydrating()
  const items = createMemo(() => {
    const values = registry.entries().map((entry) => entry.value)
    const selected = current()
    return !values.length && awaitingTabs && selected !== undefined ? [selected] : values
  })
  // Every panel looks up its tab ID. Index once per published list, retaining the first match.
  const byValue = createMemo(() => byFirstValue(registry.entries()))
  const entryOf = (value: string) =>
    isServer ? registry.current().find((entry) => entry.value === value) : byValue().get(value)

  /**
   * Fallback kept across moves until another tab is shown or the selection changes. Only a
   * move sets it, which also publishes the entries, so it needs no signal.
   */
  let fallback: Fallback | undefined
  /** Fallback last resolved from an order known to match the DOM. Only this one is kept. */
  let settled: Fallback | undefined
  /** The selection for core, which otherwise falls back to whichever tab is now first. */
  const selectionIn = (
    list: readonly string[],
    entryIn: (value: string) => TabEntry | undefined
  ) => {
    const selected = current()
    if (!fallback || fallback.selection !== selected) return selected
    if (selected !== undefined && entryIn(selected)) return selected
    const { value } = fallback.entry
    const enabled = (key: string) => !disabled() && !entryIn(key)?.disabled
    // An enabled tab still outranks a disabled fallback.
    const holds = value !== undefined && entryIn(value) && (enabled(value) || !list.some(enabled))
    return holds ? value : selected
  }

  /** Filters disabled entries only without an explicit selection, and includes that selection before its tab registers. */
  const serverItems = () => {
    const selected = current()
    const values = registry
      .current()
      .filter((entry) => selected !== undefined || !(disabled() || entry.disabled))
      .map((entry) => entry.value)
    if (selected !== undefined && !values.includes(selected)) values.push(selected)
    return values
  }
  const build = (list: readonly string[], active = focused(), entryIn = entryOf) =>
    tabs<string>({
      items: list,
      ids: {
        tab: (value) => idFor('tab', value),
        panel: (value) => idFor('panel', value),
      },
      value: selectionIn(list, entryIn),
      active,
      disabled: (value) => disabled() || (entryIn(value)?.disabled ?? false),
      panelFocusable: (value) => focusable()[value] ?? false,
      orientation: orientation(),
      direction: direction(),
      loop: own.loop,
      activationMode: own.activationMode,
      onValueChange(value) {
        if (!untrack(controlled)) setInternal(value)
        own.onValueChange?.(value)
      },
      onActiveChange(value) {
        setFocused(value)
        if (value === undefined) return
        onSettled(() => entryOf(value)?.el?.focus())
      },
    })
  const result = createMemo(() => build(items()))
  const engine = () => (isServer ? build(serverItems()) : result())
  /** Builds from entries that may not have been committed yet. */
  const buildFrom = (entries: readonly TabEntry[], active = focused()) => {
    const index = byFirstValue(entries)
    return build(
      entries.map((entry) => entry.value),
      active,
      (value) => index.get(value)
    )
  }
  /** The fallback these entries resolve to; undefined when the selection names a tab. */
  const fallbackIn = (
    entries: readonly TabEntry[],
    value: string | undefined
  ): Fallback | undefined => {
    const selection = current()
    if (value === undefined || value === selection) return undefined
    const entry = entries.find((tab) => tab.value === value)
    return entry && { selection, entry, value }
  }
  /**
   * Re-reads DOM order. A move keeps the selected tab and the tab stop that has focus. A
   * fallback first resolved in the old order, such as after a removal, resolves again.
   */
  const refresh = () => {
    const before = registry.current()
    const next = registry.refresh()
    if (next === before) return next
    const { value, active } = buildFrom(before).state
    const previous = fallbackIn(before, value)
    fallback = sameFallback(previous, settled) ? previous : undefined
    settled = fallbackIn(next, buildFrom(next).state.value)
    const stop = before.find((entry) => entry.value === active)
    if (focused() === undefined && stop?.el?.matches(':focus')) setFocused(active)
    return next
  }
  /**
   * Navigation for a key pressed on this tab. Moves, registrations and focus from the same
   * event have not reached the committed result, so rebuild when it disagrees with them.
   */
  const navigationFrom = (value: string) => {
    const next = refresh()
    const committed = engine()
    return next === registry.entries() && committed.state.active === value
      ? committed
      : buildFrom(next, value)
  }
  const associations = isServer ? serverAssociations() : undefined
  let finished = false
  /** Swaps selection attributes for markers that finish resolves against the served selection. */
  const deferred = (
    read: (parts: TabsResult<string>['parts']) => AnyPart,
    names: readonly Association[],
    element: boolean
  ): AnyPart => {
    const part = read(engine().parts)
    if (!associations || !element || finished) return part
    type Attrs = Record<string, string | number | boolean | undefined>
    const attrs = { ...part.attrs } as Attrs
    for (const name of names)
      attrs[name] = associations.attribute(name, () => {
        const value = (read(engine().parts).attrs as Attrs)[name]
        return typeof value === 'number' ? String(value) : value
      })
    return { ...part, attrs: attrs as AnyPart['attrs'] }
  }
  /** Records an author ID during SSR and points references already serialized at it. */
  const claimServerId = (part: 'tab' | 'panel', value: string, id: string) => {
    if (!associations) return
    serverIds[`${part}:${value}`] = id
    const reference = part === 'tab' ? 'aria-labelledby' : 'aria-controls'
    associations.replaceGeneratedId(reference, generatedId(part, value), () => id)
  }
  const register: TabsContextValue['register'] = (entry, snapshot) => {
    Object.assign(entry, snapshot)
    entry.registered = true
    awaitingTabs = false
    if (entry.id !== undefined) claimServerId('tab', entry.value, entry.id)
    const record = registry.register(entry)
    return {
      update(next) {
        if (fallback?.entry === entry && next.value !== entry.value) fallback = undefined
        record.update(Object.assign(entry, next))
      },
      dispose() {
        if (fallback?.entry === entry) fallback = undefined
        record.dispose()
      },
    }
  }

  const context: TabsContextValue = {
    register,
    published(entry) {
      if (!isServer) registry.entries()
      return entry.registered ? entry : undefined
    },
    claimPanelId(value, id) {
      if (isServer) claimServerId('panel', value, id)
      else setPanelIds((prev) => ({ ...prev, [value]: id }))
    },
    probePanel: (value, next) =>
      setFocusable((prev) => (prev[value] === next ? prev : { ...prev, [value]: next })),
    listPart: () => engine().parts.list,
    tabPart: (value, element) => {
      const part = deferred((parts) => parts.tab(value), TAB_SELECTION, element)
      return {
        ...part,
        on: {
          ...part.on,
          keydown(event: KeyboardEvent) {
            navigationFrom(value)
              .parts.tab(value)
              .on.keydown?.(event as never)
          },
        },
      }
    },
    panelPart: (value, element) =>
      deferred((parts) => parts.panel(value), PANEL_SELECTION, element),
    orientation,
    disabled,
  }

  const content = createMemo(() => (
    <TabsContext value={context}>{(props as { children?: JSX.Element }).children}</TabsContext>
  ))

  const part = (): AnyPart => ({
    attrs: {
      ...engine().parts.root.attrs,
      'data-disabled': disabled() ? '' : undefined,
    },
    on: {},
  })

  let el: HTMLElement | undefined
  const ref = (node: HTMLElement) => {
    el = node
    setRoot(node)
    setRef(() => own.ref, node)
  }

  onSettled(() => {
    if (!el) return
    const nearest = el.closest('[dir]')
    const value = nearest?.getAttribute('dir') ?? el.ownerDocument.dir
    setAmbient(value === 'rtl' ? 'rtl' : 'ltr')
  })
  createOrderObserver(root, refresh)
  const shown = createMemo(
    () => (isServer ? undefined : fallbackIn(registry.entries(), result().state.value)),
    { equals: sameFallback }
  )
  // The DOM is up to date here, but its order may not have been read since it changed.
  createEffect(shown, (next) => {
    if (!sameFallback(fallback, next)) fallback = undefined
    untrack(() => {
      const before = registry.current()
      if (refresh() === before) settled = next
    })
  })

  const Host = dynamic(() => (own.as ?? 'div') as ValidComponent)
  const element = (
    <Host ref={ref} {...spread(part(), { ...rest })}>
      {content()}
    </Host>
  )
  // A selection without a tab falls back as it does in the client. With no tabs at all,
  // they may still be streaming, so the selection stands.
  if (isServer && registry.current().length) {
    const values = registry.current().map((entry) => entry.value)
    served = untrack(() => build(values).state.value)
  }
  finished = true
  // eslint-disable-next-line solid/components-return-once -- isServer is fixed for this runtime.
  return associations ? associations.finish(element) : element
}

/** Tabs root with List, Tab, and Panel parts that require its context. Panels stay mounted while inactive. */
export const Tabs = /* @__PURE__ */ Object.assign(TabsRoot, {
  /** Tablist semantics and focus-leave reporting. Supply its accessible name. */
  List: TabsList,
  /** Registered button selecting the panel with the same value. */
  Tab: TabsTab,
  /** Persistently mounted panel with selection-driven hidden state and focusability probing. */
  Panel: TabsPanel,
})
