import type { NativeBooleanAttributes } from '../internal/host'
import { booleanAttribute, setRef } from '../internal/host'
import type { TabsOptions, TabsResult } from '@xenon-ui/core'
import type { AnyPart, CompositeDirection } from '@xenon-ui/core'
import { tabs } from '@xenon-ui/core'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import {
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

/** Sorts entries with known hosts by DOM position; missing hosts compare equally. */
function byDomOrder(a: TabEntry, b: TabEntry): number {
  if (!a.el || !b.el) return 0
  const relation = a.el.compareDocumentPosition(b.el)
  if (relation & Node.DOCUMENT_POSITION_FOLLOWING) return -1
  if (relation & Node.DOCUMENT_POSITION_PRECEDING) return 1
  return 0
}

/**
 * Owns tab registrations, paired IDs, selection, and the separately focused value.
 *
 * @remarks
 * Controlled mode is checked whenever value is read. Navigation schedules DOM
 * focus after settling; leaving the list clears the focused value so the selected
 * tab regains the tab stop. Ambient direction is sampled after settling without
 * observing later ancestor changes. Author root attributes override core hooks.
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

  // Keyed tab disposal unregisters while its parent computation is running.
  const [entries, setEntries] = createSignal<TabEntry[]>([], { ownedWrite: true })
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

  let registered: TabEntry[] = []
  // Until a first tab hydrates, keep showing the panel the server chose without any tab.
  let awaitingTabs = isHydrating()
  const items = createMemo(() => {
    const values = entries().map((entry) => entry.value)
    const selected = current()
    return !values.length && awaitingTabs && selected !== undefined ? [selected] : values
  })
  // Every panel looks up its tab ID. Index once per published list, retaining the first match.
  const byValue = createMemo(() => {
    const index = new Map<string, TabEntry>()
    for (const entry of entries()) if (!index.has(entry.value)) index.set(entry.value, entry)
    return index
  })
  const entryOf = (value: string) =>
    isServer ? registered.find((entry) => entry.value === value) : byValue().get(value)

  /** Filters disabled entries only without an explicit selection, and includes that selection before its tab registers. */
  const serverItems = () => {
    const selected = current()
    const values = registered
      .filter((entry) => selected !== undefined || !(disabled() || entry.disabled))
      .map((entry) => entry.value)
    if (selected !== undefined && !values.includes(selected)) values.push(selected)
    return values
  }
  const build = (list: readonly string[]) =>
    tabs<string>({
      items: list,
      ids: {
        tab: (value) => idFor('tab', value),
        panel: (value) => idFor('panel', value),
      },
      value: current(),
      active: focused(),
      disabled: (value) => disabled() || (entryOf(value)?.disabled ?? false),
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
  /** Replaces the registry, which is a plain array on the server. */
  const publish = (next: TabEntry[]) => {
    registered = next
    if (!isServer) setEntries(next)
  }
  /** Sorts on addition and removes by identity; the root observer handles retained host moves. */
  const register: TabsContextValue['register'] = (entry, snapshot) => {
    Object.assign(entry, snapshot)
    entry.registered = true
    awaitingTabs = false
    if (entry.id !== undefined) claimServerId('tab', entry.value, entry.id)
    publish([...registered, entry].sort(byDomOrder))
    return {
      update(next) {
        Object.assign(entry, next)
        publish([...registered])
      },
      dispose: () => publish(registered.filter((other) => other !== entry)),
    }
  }

  const context: TabsContextValue = {
    register,
    published(entry) {
      if (!isServer) entries()
      return entry.registered ? entry : undefined
    },
    claimPanelId(value, id) {
      if (isServer) claimServerId('panel', value, id)
      else setPanelIds((prev) => ({ ...prev, [value]: id }))
    },
    probePanel: (value, next) =>
      setFocusable((prev) => (prev[value] === next ? prev : { ...prev, [value]: next })),
    listPart: () => engine().parts.list,
    tabPart: (value, element) => deferred((parts) => parts.tab(value), TAB_SELECTION, element),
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
    setRef(() => own.ref, node)
  }

  onSettled(() => {
    if (!el) return
    const nearest = el.closest('[dir]')
    const value = nearest?.getAttribute('dir') ?? el.ownerDocument.dir
    setAmbient(value === 'rtl' ? 'rtl' : 'ltr')
    const observer = new MutationObserver(() => {
      const ordered = [...registered].sort(byDomOrder)
      if (ordered.some((entry, index) => entry !== registered[index])) {
        publish(ordered)
      }
    })
    observer.observe(el, { childList: true, subtree: true })
    return () => observer.disconnect()
  })

  const Host = dynamic(() => (own.as ?? 'div') as ValidComponent)
  const element = (
    <Host ref={ref} {...spread(part(), { ...rest })}>
      {content()}
    </Host>
  )
  // A selection without a tab falls back as it does in the client. With no tabs at all,
  // they may still be streaming, so the selection stands.
  if (isServer && registered.length) {
    const values = registered.map((entry) => entry.value)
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
