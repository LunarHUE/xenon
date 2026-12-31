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
const order = (a: Entry, b: Entry) =>
  a.host.el && b.host.el ? (a.host.el.compareDocumentPosition(b.host.el) & 4 ? -1 : 1) : 0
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
 * Registration sorts known hosts. Child-list mutations refresh navigation order
 * after the mutation observer runs, including moves that preserve item owners.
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
  const [entries, setEntries] = createSignal<Entry[]>([], { ownedWrite: true })
  const typeahead = createTypeaheadBuffer()
  const [anchor, setAnchor] = createSignal<string>()
  const [ambient, setAmbient] = createSignal<'ltr' | 'rtl'>('ltr', { ownedWrite: true })
  let registered: Entry[] = []
  let host: HTMLElement | undefined
  let focusing = false
  /** Options rendered on the server by value, in render order. */
  const rendered = new Map<string, Entry>()
  /** Mounted options by value. The first of a repeated value wins. */
  const byValue = createMemo(() => {
    const index = new Map<string, Entry>()
    for (const entry of entries())
      if (!index.has(entry.snapshot.value)) index.set(entry.snapshot.value, entry)
    return index
  })
  const entryFor = (key: string) => (isServer ? rendered : byValue()).get(key)
  const textFor = (key: string) => {
    const entry = entryFor(key)
    return entry?.snapshot.textValue ?? entry?.host.el?.textContent ?? key
  }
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
  const build = (items: readonly string[]) =>
    listbox({
      items,
      value: selection(),
      activeValue: requested(),
      selectionMode: own.selectionMode,
      disabled: booleanAttribute(own.disabled),
      readonly: booleanAttribute(own.readonly),
      loop: own.loop,
      orientation: own.orientation,
      dir: own.dir ?? ambient(),
      virtualFocus: own.virtualFocus,
      id: own.id ?? base,
      isItemDisabled: (key) =>
        own.items ? !!data().get(key)?.disabled : (entryFor(key)?.snapshot.disabled ?? false),
      textValue: (key) => (own.items ? (data().get(key)?.textValue ?? key) : textFor(key)),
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
    build(
      own.items
        ? own.items.map((item) => item.value)
        : entries().map((entry) => entry.snapshot.value)
    )
  )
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
    const part = engine().parts.root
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
      const publish = (next: Entry[]) => {
        registered = next
        setEntries(next)
      }
      publish([...registered, entry].sort(order))
      return {
        update(next) {
          entry.snapshot = next
          host.value = next.value
          publish([...registered])
        },
        dispose: () => publish(registered.filter((other) => other !== entry)),
      }
    },
    published(host) {
      if (!isServer) entries()
      return host.value
    },
    item: (value) => (associations ? serverItem(value) : engine().parts.item(value)),
  }
  onSettled(() => {
    const direction =
      own.dir ??
      host?.parentElement?.closest('[dir]')?.getAttribute('dir') ??
      host?.ownerDocument.dir
    setAmbient(direction === 'rtl' ? 'rtl' : 'ltr')
    if (!host) return
    const observer = new MutationObserver(() => {
      const ordered = [...registered].sort(order)
      if (ordered.some((entry, index) => entry !== registered[index])) {
        registered = ordered
        setEntries(registered)
      }
    })
    observer.observe(host, { childList: true, subtree: true })
    return () => observer.disconnect()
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
