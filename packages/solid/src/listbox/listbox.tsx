import { listbox, getListboxItemId } from '@xenon-ui/core/listbox'
import type { ListboxOptions as CoreListboxOptions, ListboxValue } from '@xenon-ui/core/listbox'
import type { AnyPart } from '@xenon-ui/core'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  isHydrating,
  omit,
  onCleanup,
  onSettled,
  untrack,
  useContext,
} from 'solid-js'
import { serverAssociations } from '../field/server-associations'
import type { NativeBooleanAttributes } from '../internal/host'
import { booleanAttribute, setRef } from '../internal/host'
import { createOrderObserver } from '../internal/order-observer'
import { createOrderedRegistry } from '../internal/ordered-registry'
import { createRegistration } from '../internal/registration'
import type { Registration } from '../internal/registration'
import { createTypeaheadBuffer } from '../internal/typeahead-buffer'
import { spread } from '../spread'
import { VirtualList, useVirtualList } from '../virtual-list/virtual-list'
import type {
  VirtualItem,
  VirtualListContextValue,
  VirtualOptions,
} from '../virtual-list/virtual-list'

type ListboxOptions = NativeBooleanAttributes<CoreListboxOptions>

/**
 * Listbox state, navigation, and host configuration.
 * Undefined value/activeValue props use internal state; callbacks run after state updates.
 * Items, typeahead, and range-selection anchors are managed by the adapter.
 */
interface Own extends Omit<
  ListboxOptions,
  | 'items'
  | 'id'
  | 'isItemDisabled'
  | 'textValue'
  | 'search'
  | 'onSearchChange'
  | 'anchorValue'
  | 'onAnchorChange'
> {
  /** Initial uncontrolled selection. Later changes are ignored. */
  defaultValue?: ListboxOptions['value']
  /** Horizontal navigation direction; inherits the nearest dir after settling. */
  dir?: ListboxOptions['dir']
  /** Initial uncontrolled active identity. */
  defaultActiveValue?: ListboxOptions['activeValue']
  /** Receives the rendered host. */
  ref?: unknown
  /**
   * Every option as data, in order. Required with `virtual`, where navigation,
   * typeahead and selection work over this list instead of the mounted items.
   */
  items?: readonly ListboxItemData[]
  /**
   * Render only the options in view; the root becomes the scroll container. Needs
   * `items`. Read once. Focus that scrolls out stays on the root and returns with its row.
   */
  virtual?: VirtualOptions
  /** With `virtual`, renders the contents of one option. Defaults to its text or value. */
  renderItem?: (item: ListboxItemData) => JSX.Element
}
/** One option of a data-driven listbox. */
export interface ListboxItemData {
  /** Unique selection identity. */
  value: string
  /** Searchable label; defaults to the value. */
  textValue?: string
  /** Skip during navigation and selection. */
  disabled?: boolean
}
/** Polymorphic listbox root. Supply an accessible name and unique string values. */
export type ListboxProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof Own, 'ref'> | 'as'
> &
  Omit<Own, 'ref'> & {
    /** Root host; defaults to div. Custom hosts must forward attributes and refs. */
    as?: T
  }
/** Option identity, searchable text, and disabled behavior. */
interface ItemOwn {
  /** Unique selection identity used to derive a stable ID under the root ID. */
  value: string
  /** Searchable label, otherwise current host text content or value. */
  textValue?: string
  /** Skip this option during navigation and selection. */
  disabled?: JSX.BooleanAttribute
  /** Receives the rendered option host. */
  ref?: unknown
}
/** Polymorphic option host; author handlers may cancel core behavior. */
export type ListboxItemProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof ItemOwn, 'ref'> | 'as'
> &
  Omit<ItemOwn, 'ref'> & {
    /** Option host; defaults to div. */
    as?: T
  }
/** Plain values a mounted option publishes to the root. */
interface ItemSnapshot {
  /** Selection identity. */
  value: string
  /** Exclusion state. */
  disabled: boolean
  /** Author label. Without one, typeahead reads the host's text when it searches. */
  textValue: string | undefined
}
/** Current focus target of an option, and the state the root holds for it. */
interface ItemHost {
  /** Actual host, available after rendering. */
  el?: HTMLElement
  /** Selection identity last published to the root; undefined until the option registers. */
  value?: string
}
/** Registered option. The entry keeps its identity while its snapshot changes. */
interface Entry {
  snapshot: ItemSnapshot
  readonly host: ItemHost
}
/** Active option when none is requested, or the requested one is absent or disabled. */
interface Fallback {
  entry: Entry
  /** Value at the time, since a renamed entry keeps its identity. */
  value: string
  requested: string | undefined
  /** Serialized selection. */
  selection: string
}
const sameFallback = (a: Fallback | undefined, b: Fallback | undefined) =>
  a?.entry === b?.entry &&
  a?.value === b?.value &&
  a?.requested === b?.requested &&
  a?.selection === b?.selection
/** Indexes options by value. The first of a repeated value wins. */
function byFirstValue(entries: readonly Entry[]): ReadonlyMap<string, Entry> {
  const index = new Map<string, Entry>()
  for (const entry of entries)
    if (!index.has(entry.snapshot.value)) index.set(entry.snapshot.value, entry)
  return index
}
const valuesOf = (entries: readonly Entry[]) => entries.map((entry) => entry.snapshot.value)
/** Root-owned engine and option registration. */
interface ContextValue {
  /** Current core snapshot. */
  engine(): ReturnType<typeof listbox>
  /** Registers an option, in DOM order on the client and render order on the server. */
  register(snapshot: ItemSnapshot, host: ItemHost): Registration<ItemSnapshot>
  /** Reads an option's published value, tracking the registry; undefined until it registers. */
  published(host: ItemHost): string | undefined
  /** Semantics and handlers of one option. */
  item(value: string): AnyPart
  /** Whether pointerdown must preserve an external focus owner. */
  virtualFocus(): boolean
}
const Context = /* @__PURE__ */ createContext<ContextValue>()
/**
 * Owns controlled/uncontrolled selection, active identity, DOM order, and a 700ms
 * typeahead timeout. Roving focus is the default; virtualFocus leaves DOM focus
 * with the caller. Initialization and focus navigation do not change selection.
 * Without items data, options follow DOM order. Keys and clicks read moves made earlier
 * in the same event, and one observer publishes the rest. A move alone keeps the active
 * option. With items data, that order applies and nothing is observed.
 */
export function ListboxRoot<T extends ValidComponent = 'div'>(props: ListboxProps<T>): JSX.Element {
  const own = props as Own & { as?: ValidComponent; id?: string; children?: JSX.Element }
  const base = createUniqueId()
  const rest = omit(
    props as Record<string, unknown>,
    'as',
    'children',
    'ref',
    'value',
    'defaultValue',
    'onValueChange',
    'selectionMode',
    'disabled',
    'readonly',
    'loop',
    'orientation',
    'dir',
    'virtualFocus',
    'activeValue',
    'defaultActiveValue',
    'onActiveChange',
    'items',
    'virtual',
    'renderItem'
  )
  const [value, setValue] = createSignal<ListboxValue>(untrack(() => own.defaultValue))
  const [activeValue, setActiveValue] = createSignal<string | undefined>(
    untrack(() => own.defaultActiveValue)
  )
  const registry = createOrderedRegistry<Entry>((entry) => entry.host.el)
  const [root, setRoot] = createSignal<HTMLElement | undefined>(undefined, { ownedWrite: true })
  const typeahead = createTypeaheadBuffer()
  const [anchor, setAnchor] = createSignal<string>()
  const [ambient, setAmbient] = createSignal<'ltr' | 'rtl'>('ltr', { ownedWrite: true })
  let host: HTMLElement | undefined
  let focusing = false
  /** Options rendered on the server by value, in render order. */
  const rendered = new Map<string, Entry>()
  /** Mounted options by value. */
  const byValue = createMemo(() => byFirstValue(registry.entries()))
  const entryFor = (key: string) => (isServer ? rendered : byValue()).get(key)
  const textOf = (key: string, entry: Entry | undefined) =>
    entry?.snapshot.textValue ?? entry?.host.el?.textContent ?? key
  const virtual = untrack(() => own.virtual)
  const [list, setList] = createSignal<VirtualListContextValue | undefined>(undefined, {
    ownedWrite: true,
  })
  const [pending, setPending] = createSignal<string | undefined>(undefined, { ownedWrite: true })
  /** Mounted virtual rows by value. */
  const rows = new Map<string, HTMLElement>()
  const data = createMemo(() => new Map((own.items ?? []).map((item) => [item.value, item])))
  const indexOf = createMemo(
    () => new Map((own.items ?? []).map((item, index) => [item.value, index]))
  )
  /** Reports each request once; synchronous DOM focus events must not report it again. */
  const focus = (next: string) => {
    if (focusing) return
    focusing = true
    try {
      const previous = own.activeValue ?? untrack(activeValue)
      if (own.activeValue === undefined) setActiveValue(next)
      if (previous !== next) own.onActiveChange?.(next)
      if (own.virtualFocus) return
      if (!virtual) {
        entryFor(next)?.host.el?.focus({ preventScroll: true })
        return
      }
      const row = rows.get(next)
      if (row) row.focus({ preventScroll: true })
      else setPending(next)
      const index = untrack(indexOf).get(next)
      if (index !== undefined) untrack(list)?.scrollToIndex(index)
    } finally {
      focusing = false
    }
  }
  const selection = () => own.value ?? value()
  const requested = () => own.activeValue ?? activeValue()
  const selectionKey = () => JSON.stringify(selection())
  /**
   * Fallback kept across moves until another option is active or the request or selection
   * changes. Only a move sets it, which also publishes the entries, so it needs no signal.
   */
  let fallback: Fallback | undefined
  /** Fallback last resolved from an order known to match the DOM. Only this one is kept. */
  let settled: Fallback | undefined
  /** The active option for core, which otherwise falls back to the option that is now first. */
  const activeIn = (entryIn: (key: string) => Entry | undefined) => {
    const key = requested()
    if (own.items || !fallback || fallback.requested !== key) return key
    const entry = key === undefined ? undefined : entryIn(key)
    if (entry && !entry.snapshot.disabled) return key
    return fallback.selection === selectionKey() ? fallback.entry.snapshot.value : key
  }
  const build = (items: readonly string[], entryIn = entryFor) =>
    listbox({
      items,
      value: selection(),
      activeValue: activeIn(entryIn),
      selectionMode: own.selectionMode,
      disabled: booleanAttribute(own.disabled),
      readonly: booleanAttribute(own.readonly),
      loop: own.loop,
      orientation: own.orientation,
      dir: own.dir ?? ambient(),
      virtualFocus: own.virtualFocus,
      id: own.id ?? base,
      isItemDisabled: (key) =>
        own.items ? !!data().get(key)?.disabled : (entryIn(key)?.snapshot.disabled ?? false),
      textValue: (key) =>
        own.items ? (data().get(key)?.textValue ?? key) : textOf(key, entryIn(key)),
      search: typeahead.search(),
      anchorValue: anchor(),
      onAnchorChange: setAnchor,
      onActiveChange: focus,
      onValueChange(next) {
        if (own.value === undefined) setValue(next)
        own.onValueChange?.(next)
      },
      onSearchChange: typeahead.update,
    })
  const engine = createMemo(() =>
    build(own.items ? own.items.map((item) => item.value) : valuesOf(registry.entries()))
  )
  /** Builds from entries that may not have been committed yet. */
  const buildFrom = (entries: readonly Entry[]) => {
    const index = byFirstValue(entries)
    return build(valuesOf(entries), (key) => index.get(key))
  }
  /** The fallback these entries resolve to; undefined when the requested option is active. */
  const fallbackIn = (
    entries: readonly Entry[],
    value: string | undefined
  ): Fallback | undefined => {
    const request = requested()
    if (value === undefined || value === request) return undefined
    const entry = entries.find((option) => option.snapshot.value === value)
    return entry && { entry, value, requested: request, selection: selectionKey() }
  }
  /**
   * Re-reads DOM order. A move keeps the active option, even one that was only a fallback. A
   * fallback first resolved in the old order, such as after a removal, resolves again.
   */
  const refresh = () => {
    const before = registry.current()
    const next = registry.refresh()
    if (next !== before) {
      const previous = fallbackIn(before, buildFrom(before).state.activeValue)
      fallback = sameFallback(previous, settled) ? previous : undefined
      settled = fallbackIn(next, buildFrom(next).state.activeValue)
    }
    return next
  }
  /** Current parts for an event, including moves the committed engine has not seen. */
  const latest = () => {
    if (own.items) return engine()
    const next = refresh()
    return next === registry.entries() ? engine() : buildFrom(next)
  }
  // The server memo runs before any option registers, so without items data the root
  // defers the attributes that depend on its options until they have rendered.
  const associations = isServer && !untrack(() => own.items) ? serverAssociations() : undefined
  /** The option already written as active on the server. */
  let written: string | undefined
  const serverItem = (value: string): AnyPart => {
    if (written !== undefined && written !== value) return engine().parts.item(value)
    // Later options are unknown, except that a requested or selected value outranks the
    // first enabled option. Expect those to render, so at most one option is active.
    const expected = [requested(), selection()].flat().filter((key) => key !== undefined)
    const next = build([...new Set([...rendered.keys(), ...expected])])
    if (next.state.activeValue === value) written = value
    return next.parts.item(value)
  }
  const serverRoot = () => {
    const { state, parts } = build([...rendered.keys()])
    // An expected option can turn out disabled or absent. The root then keeps the tab stop.
    return state.activeValue === written ? parts.root.attrs : { ...parts.root.attrs, tabindex: 0 }
  }
  const rootPart = (): AnyPart => {
    const core = engine().parts.root
    const part: AnyPart = {
      ...core,
      on: {
        ...core.on,
        keydown(event: KeyboardEvent) {
          // An option that handled the key has already prevented it.
          if (!event.defaultPrevented) latest().parts.root.on.keydown?.(event as never)
        },
      },
    }
    // Custom hosts may inspect their props, so they never receive deferred attributes.
    if (!associations || typeof (own.as ?? 'div') !== 'string') return part
    const defer = (name: 'tabindex' | 'aria-activedescendant' | 'data-empty') => {
      const read = () => serverRoot()[name]?.toString()
      return associations.attribute(name, read)
    }
    return {
      ...part,
      attrs: {
        ...part.attrs,
        tabindex: defer('tabindex'),
        'aria-activedescendant': defer('aria-activedescendant'),
        'data-empty': defer('data-empty'),
      },
    }
  }
  const clientItem = (value: string): AnyPart => {
    const part = engine().parts.item(value)
    return {
      ...part,
      on: {
        ...part.on,
        // A shift click selects a range, which depends on the order too.
        click(event: MouseEvent) {
          latest()
            .parts.item(value)
            .on.click?.(event as never)
        },
        keydown(event: KeyboardEvent) {
          latest()
            .parts.item(value)
            .on.keydown?.(event as never)
        },
      },
    }
  }
  const context: ContextValue = {
    engine,
    virtualFocus: () => own.virtualFocus ?? false,
    register(snapshot, host) {
      const entry: Entry = { snapshot, host }
      host.value = snapshot.value
      if (isServer) {
        // Rendered options stay for the whole request. A retried boundary creates its
        // options again, and replacing them in the map keeps their render order.
        rendered.set(snapshot.value, entry)
        return { update() {}, dispose() {} }
      }
      const record = registry.register(entry)
      return {
        update(next) {
          if (fallback?.entry === entry && next.value !== entry.snapshot.value) fallback = undefined
          entry.snapshot = next
          host.value = next.value
          record.update(entry)
        },
        dispose() {
          if (fallback?.entry === entry) fallback = undefined
          record.dispose()
        },
      }
    },
    published(host) {
      if (!isServer) registry.entries()
      return host.value
    },
    item: (value) => (associations ? serverItem(value) : clientItem(value)),
  }
  onSettled(() => {
    const direction =
      own.dir ??
      host?.parentElement?.closest('[dir]')?.getAttribute('dir') ??
      host?.ownerDocument.dir
    setAmbient(direction === 'rtl' ? 'rtl' : 'ltr')
  })
  createOrderObserver(() => (virtual || own.items ? undefined : root()), refresh)
  const shown = createMemo(
    () =>
      isServer || own.items
        ? undefined
        : fallbackIn(registry.entries(), engine().state.activeValue),
    { equals: sameFallback }
  )
  // The DOM is up to date here, but its order may not have been read since it changed.
  createEffect(shown, (next) => {
    if (!sameFallback(fallback, next)) fallback = undefined
    untrack(() => {
      if (own.items) return
      const before = registry.current()
      if (refresh() === before) settled = next
    })
  })
  // A keyboard move to an unmounted row scrolls it in; focus it once it renders.
  createEffect(
    () => {
      const value = pending()
      const index = value === undefined ? undefined : indexOf().get(value)
      return index !== undefined && list()?.isRendered(index) ? value : undefined
    },
    (value) => {
      if (value === undefined) return
      setPending(undefined)
      rows.get(value)?.focus({ preventScroll: true })
    }
  )
  const content = createMemo(() => <Context value={context}>{own.children}</Context>)
  if (virtual) {
    const render =
      untrack(() => own.renderItem) ?? ((item: ListboxItemData) => item.textValue ?? item.value)
    const getKey = createMemo(() => {
      const items = own.items ?? []
      return (index: number) => items[index]?.value ?? index
    })
    function Bind(): JSX.Element {
      if (!isServer) {
        setList(useVirtualList())
        onCleanup(() => setList(undefined))
      }
      return undefined
    }
    function Row(row: { item: VirtualItem }): JSX.Element {
      const value = String(untrack(() => row.item.key))
      const item = untrack(() => data().get(value)) ?? { value }
      let element: HTMLElement | undefined
      onCleanup(() => {
        if (element && rows.get(value) === element) rows.delete(value)
      })
      return (
        <VirtualList.Item
          item={row.item}
          {...spread(engine().parts.item(value))}
          ref={(node: HTMLElement) => {
            element = node
            rows.set(value, node)
          }}
        >
          {render(item)}
        </VirtualList.Item>
      )
    }
    // eslint-disable-next-line solid/components-return-once -- virtual is read once.
    return (
      <VirtualList
        as={own.as}
        ref={(node: HTMLElement) => {
          host = node
          setRef(() => own.ref, node)
        }}
        {...spread(
          {
            ...engine().parts.root,
            on: {
              ...engine().parts.root.on,
              // Focus parked on the root for a scrolled-out row must not pull the list back.
              focus(event: FocusEvent & { currentTarget: HTMLDivElement }) {
                if (!untrack(list)?.holding()) engine().parts.root.on.focus?.(event)
              },
            },
          },
          { ...rest }
        )}
        {...virtual}
        count={own.items?.length ?? 0}
        getKey={getKey()}
      >
        <Bind />
        <VirtualList.Viewport>{(item: VirtualItem) => <Row item={item} />}</VirtualList.Viewport>
      </VirtualList>
    )
  }
  const Host = dynamic(() => own.as ?? 'div')
  const element = (
    <Host
      ref={(node: HTMLElement) => {
        host = node
        setRoot(node)
        setRef(() => own.ref, node)
      }}
      {...spread(rootPart(), { ...rest })}
    >
      {content()}
    </Host>
  )
  // eslint-disable-next-line solid/components-return-once -- isServer is fixed for this runtime.
  return associations ? associations.finish(element) : element
}
/** Registers an enabled-only option with the nearest Listbox. Throws without a root. */
export function ListboxItem<T extends ValidComponent = 'div'>(
  props: ListboxItemProps<T>
): JSX.Element {
  const own = props as ItemOwn & { as?: ValidComponent }
  const context = useContext(Context)
  if (!context) throw new Error('Listbox.Item must be rendered inside <Listbox>')
  const rest = omit(
    props as Record<string, unknown>,
    'as',
    'ref',
    'value',
    'textValue',
    'disabled',
    'children'
  )
  const children = createMemo(() => props.children as JSX.Element)
  const host: ItemHost = {}
  createRegistration<ItemSnapshot>(
    () => ({
      value: own.value,
      disabled: booleanAttribute(own.disabled),
      textValue: own.textValue,
    }),
    (snapshot) => context.register(snapshot, host)
  )
  // The root's part follows the published value, so render from that too. Reading the prop
  // as well would render each change twice, first against the root's old options. Keeping
  // the last value once registered stops the prop from rerunning the host.
  const initial = createMemo<string | undefined>((last) =>
    host.value === undefined ? own.value : last
  )
  // A streamed shell can mark the wrong option active while an earlier one is suspended.
  // Solid records attributes without writing them during hydration, so read values that
  // differ from every settled one until then, and the change is written.
  const [hydrating, setHydrating] = createSignal(isHydrating())
  onSettled(() => {
    setHydrating(false)
  })
  const part = () => {
    const core = context.item(context.published(host) ?? initial()!)
    return {
      ...core,
      attrs: hydrating()
        ? { ...core.attrs, tabindex: undefined, 'data-highlighted': false }
        : core.attrs,
      on: {
        ...core.on,
        pointerdown(event: PointerEvent) {
          if (context.virtualFocus()) event.preventDefault()
        },
      },
    }
  }
  const Host = dynamic(() => own.as ?? 'div')
  return (
    <Host
      ref={(node: HTMLElement) => {
        host.el = node
        setRef(() => own.ref, node)
      }}
      {...spread(part(), { ...rest })}
    >
      {children()}
    </Host>
  )
}
/** Standalone listbox with single/multiple selection and compound options. */
export const Listbox = /* @__PURE__ */ Object.assign(ListboxRoot, {
  /** Root alias for explicit compound composition. */
  Root: ListboxRoot,
  /** Option requiring a Listbox ancestor. */
  Item: ListboxItem,
})
export { getListboxItemId }
export type { ListboxValue }
