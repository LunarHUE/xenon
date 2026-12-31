import { booleanAttribute, setRef } from '../internal/host'
import type { MenubarOptions } from '@xenon-ui/core/menubar'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import {
  createContext,
  createMemo,
  createSignal,
  createUniqueId,
  omit,
  onCleanup,
  onSettled,
  untrack,
  useContext,
} from 'solid-js'
import { menubar } from '@xenon-ui/core/menubar'
import { MenuRoot } from '../menu/root'
import type { MenuProps } from '../menu/root'
import { MenuContent } from '../menu/content'
import type { MenuContentProps } from '../menu/content'
import { MenuContext, useMenu } from '../menu/context'
import type { MenuContextValue, MenuTriggerEntry } from '../menu/context'
import { createOrderObserver } from '../internal/order-observer'
import { createOrderedRegistry } from '../internal/ordered-registry'
import { createRegistration } from '../internal/registration'
import type { Registration } from '../internal/registration'
import { spread } from '../spread'

/**
 * One top-level menu. The bar and its sibling menus read `value` and the trigger's `id` and
 * `disabled` in their own computations, so these return published snapshots, never props.
 */
interface Entry {
  value(): string
  menu: MenuContextValue
  trigger?: MenuTriggerEntry
}
interface BarContext {
  value(): string | undefined
  /** Adds a menu once its trigger renders. Cleanup does nothing after another trigger took over the menu. */
  register(entry: Entry, trigger: MenuTriggerEntry): () => void
  /** Places triggers registered since the last call, once their hosts are in the document. */
  place(): void
  activate(entry: Entry | undefined, edge?: 'first' | 'last' | 'content'): void
  change(value: string | undefined): void
  /** Whether a menu is closing because another one was requested. */
  switching(): boolean
  /** Hosts of the other enabled triggers. */
  siblings(entry: Entry): HTMLElement[]
  engine(): ReturnType<typeof menubar<Entry>>
  focus(entry: Entry): void
  move(entry: Entry, event: KeyboardEvent): void
  dir(): 'ltr' | 'rtl'
}
const BarContext = /* @__PURE__ */ createContext<BarContext>()
const EntryContext = /* @__PURE__ */ createContext<Entry>()
function useBar() {
  const bar = useContext(BarContext)
  if (!bar) throw new Error('Menubar parts must be rendered inside Menubar')
  return bar
}
/** Menubar container props and caller-owned open identity. */
export type MenubarProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  'value' | 'defaultValue' | 'onValueChange'
> & {
  /** Container host; defaults to div. Supply aria-label or aria-labelledby. */
  as?: T
  /** Controlled open menu identity; null closes all menus and undefined uses internal state. Empty string is a valid identity. */
  value?: string | null
  /** Initial uncontrolled open menu identity; defaults to null. */
  defaultValue?: string | null
  /** Reports requested open identity; null means all closed. Initialization is silent. */
  onValueChange?: (value: string | null) => void
  /** Top-level navigation axis; defaults to horizontal. */
  orientation?: MenubarOptions<string>['orientation']
  /** Wrap enabled trigger navigation; defaults to true. */
  loop?: MenubarOptions<string>['loop']
  /** Navigation direction; defaults to ltr. */
  dir?: MenubarOptions<string>['dir']
}
/** Persistent menuitem row with one open popup and an enabled roving tab stop. Focus alone and hover over a closed bar never open a menu. */
export function MenubarRoot<T extends ValidComponent = 'div'>(props: MenubarProps<T>): JSX.Element {
  const own = props as MenubarProps<'div'>
  const [internal, setInternal] = createSignal<string | null>(
    untrack(() => props.defaultValue ?? null),
    { ownedWrite: true }
  )
  const [root, setRoot] = createSignal<HTMLElement | undefined>(undefined, { ownedWrite: true })
  const menus = createOrderedRegistry<Entry>((entry) => entry.trigger?.element)
  const registrations = new Map<Entry, Registration<Entry>>()
  let unplaced = false
  createOrderObserver(root, menus.refresh)
  // Popup disposal can synchronously restore native focus during reconciliation.
  const [active, setActive] = createSignal<Entry | undefined>(undefined, { ownedWrite: true })
  const value = () => {
    const selected = props.value === undefined ? internal() : props.value
    return selected === null ? undefined : selected
  }
  const change = (next: string | undefined) => {
    if (next === untrack(value)) return
    if (props.value === undefined) setInternal(next ?? null)
    props.onValueChange?.(next ?? null)
  }
  function focus(entry: Entry) {
    setActive(entry)
    entry.trigger?.element?.focus({ preventScroll: true })
  }
  let switching = false
  function activate(entry: Entry | undefined, edge: 'first' | 'last' | 'content' = 'first') {
    const previous = menus.current().find((item) => item.value() === value())
    if (previous && previous !== entry) {
      previous.menu.resetChildren()
      if (!entry) {
        previous.menu.closeAll(false)
        return
      }
      // The target is the only value to report. An owner that rejects it keeps
      // the previous menu open.
      switching = true
      try {
        previous.menu.change(false)
      } finally {
        switching = false
      }
    }
    if (entry?.trigger) {
      setActive(entry)
      entry.menu.activate(entry.trigger, edge)
    } else if (!entry) change(undefined)
  }
  function navigate(entry: Entry) {
    const opened = value() !== undefined
    focus(entry)
    if (opened) activate(entry)
  }
  const build = (items: readonly Entry[]) =>
    menubar({
      items,
      active: active(),
      value: items.find((entry) => entry.value() === value()),
      disabled: (entry: Entry) => !entry.trigger || entry.trigger.disabled(),
      textValue: (entry: Entry) => entry.trigger?.element?.textContent ?? '',
      orientation: props.orientation,
      dir: props.dir,
      loop: props.loop,
      onActiveChange: navigate,
      onValueChange: activate,
    })
  /** Navigates from the order at the key press, which the published engine can lag behind. */
  const keydown = (entry: Entry, event: KeyboardEvent) =>
    untrack(() =>
      build(menus.refresh())
        .parts.trigger(entry)
        .on.keydown?.(event as never)
    )
  const compute = () => build(menus.entries())
  const memo = createMemo(compute)
  const engine = isServer ? compute : memo
  const bar: BarContext = {
    value,
    change,
    switching: () => switching,
    siblings: (entry) =>
      menus
        .entries()
        .flatMap((item) =>
          item !== entry && item.trigger?.element && !item.trigger.disabled()
            ? [item.trigger.element]
            : []
        ),
    activate,
    engine,
    focus,
    dir: () => props.dir ?? 'ltr',
    register(entry, trigger) {
      entry.trigger = trigger
      unplaced = true
      const registration = registrations.get(entry)
      // Updating also makes the engine read a replacement trigger.
      if (registration) registration.update(entry)
      else registrations.set(entry, menus.register(entry))
      return () => {
        if (entry.trigger !== trigger) return
        registrations.get(entry)?.dispose()
        registrations.delete(entry)
        if (isServer) return
        // Removing an uncontrolled open menu ends the session. Otherwise the
        // next arrow movement treats its stale identity as an open popup.
        // A replacement registered under the same value keeps it.
        untrack(() => {
          const closing = entry.value()
          if (props.value !== undefined || internal() !== closing) return
          if (!menus.current().some((item) => item.value() === closing)) setInternal(null)
        })
      }
    },
    place() {
      if (!unplaced) return
      unplaced = false
      menus.refresh()
    },
    move: keydown,
  }
  const rest = omit(
    props as Record<string, unknown>,
    'as',
    'children',
    'ref',
    'value',
    'defaultValue',
    'onValueChange',
    'orientation',
    'loop'
  )
  const children = createMemo(() => <BarContext value={bar}>{own.children}</BarContext>)
  const Host = dynamic(() => own.as ?? 'div')
  return (
    <Host
      {...spread(engine().parts.root, { ...rest })}
      ref={(element: HTMLElement) => {
        setRoot(element)
        setRef(() => own.ref, element)
      }}
    >
      {children()}
    </Host>
  )
}
/** One top-level menu's identity and shared Menu settings. */
export interface MenubarMenuProps extends Omit<MenuProps, 'open' | 'defaultOpen' | 'children'> {
  /** Trigger, positioner, and item parts for this menu. */
  children?: JSX.Element
  /** Unique identity within this menubar. */
  value: string
}
/** Connects a top-level Menu state provider to the containing menubar. */
export function MenubarMenu(props: MenubarMenuProps): JSX.Element {
  const bar = useBar()
  const rest = omit(
    props as unknown as Record<string, unknown>,
    'children',
    'value',
    'onOpenChange'
  )
  // Trigger cleanup asks whether the menu is open, when props.value may already be stale.
  const open = createMemo(() => bar.value() === props.value)
  function Bridge(): JSX.Element {
    const menu = useMenu('Menubar.Menu')
    const [value, setValue] = createSignal(untrack(() => props.value))
    const entry: Entry = { value, menu }
    createRegistration(
      () => props.value,
      (first) => {
        if (!isServer) setValue(first)
        return { update: setValue, dispose() {} }
      }
    )
    const context: MenuContextValue = {
      ...menu,
      siblingTriggers: () => bar.siblings(entry),
      // The menu that replaces this one takes focus instead of the trigger.
      restore: () => menu.restore() && (bar.value() === undefined || bar.value() === value()),
    }
    const children = createMemo(() => (
      <MenuContext value={context}>
        <EntryContext value={entry}>{props.children as JSX.Element}</EntryContext>
      </MenuContext>
    ))
    return <>{children()}</>
  }
  return (
    <MenuRoot
      {...rest}
      dir={props.dir ?? bar.dir()}
      open={open()}
      onOpenChange={(open) => {
        if (open || !bar.switching()) bar.change(open ? props.value : undefined)
        props.onOpenChange?.(open)
      }}
    >
      <Bridge />
    </MenuRoot>
  )
}
/** Top-level button props. */
export type MenubarTriggerProps<T extends ValidComponent = 'button'> = Omit<
  ComponentProps<T>,
  'as'
> & {
  /** Trigger host; defaults to button. */
  as?: T
  /** Skip this trigger during navigation and block opening. */
  disabled?: JSX.BooleanAttribute
}
/** Menuitem trigger with roving focus, click toggling, and hover switching only while a menu is open. */
export function MenubarTrigger<T extends ValidComponent = 'button'>(
  props: MenubarTriggerProps<T>
): JSX.Element {
  const bar = useBar()
  const entry = useContext(EntryContext)
  if (!entry) throw new Error('Menubar.Trigger must be rendered inside Menubar.Menu')
  const own = props as MenubarTriggerProps<'button'>
  const id = createUniqueId()
  const currentId = () => (typeof own.id === 'string' ? own.id : id)
  const [publishedId, setPublishedId] = createSignal(untrack(currentId))
  const [disabled, setDisabled] = createSignal(untrack(() => booleanAttribute(own.disabled)))
  const trigger: MenuTriggerEntry = {
    id: publishedId,
    disabled,
    payload: () => undefined,
  }
  // Registering while rendering gives the first render its tab stop and SSR its associations.
  onCleanup(entry.menu.registerTrigger(trigger))
  onCleanup(bar.register(entry, trigger))
  onSettled(() => bar.place())
  const publish = (next: { id: string; disabled: boolean }) => {
    if (isServer) return
    setPublishedId(next.id)
    setDisabled(next.disabled)
  }
  createRegistration(
    () => ({ id: currentId(), disabled: booleanAttribute(own.disabled) }),
    (first) => {
      publish(first)
      return { update: publish, dispose() {} }
    }
  )
  const rest = omit(props as Record<string, unknown>, 'as', 'children', 'ref', 'disabled')
  const part = () => {
    const shared = bar.engine().parts.trigger(entry)
    return {
      ...shared,
      attrs: {
        ...shared.attrs,
        id: currentId(),
        'aria-controls': entry.menu.association('aria-controls', () =>
          entry.menu.open() ? entry.menu.contentId() : undefined
        ),
        'data-state': entry.menu.open() ? 'open' : 'closed',
      },
      on: {
        ...shared.on,
        keydown(event: KeyboardEvent) {
          bar.move(entry, event)
        },
        focus() {
          bar.focus(entry)
        },
        pointerenter() {
          if (bar.value() !== undefined && bar.value() !== entry.value() && !trigger.disabled())
            bar.activate(entry, 'content')
        },
      },
    }
  }
  const children = createMemo(() => own.children)
  const Host = dynamic(() => own.as ?? 'button')
  return (
    <Host
      {...spread(part(), { ...rest })}
      ref={(element: HTMLElement) => {
        trigger.element = element
        entry.menu.setTrigger(element)
        setRef(() => own.ref, element)
      }}
    >
      {children()}
    </Host>
  )
}
/** Menu surface props; horizontal keys hand focus to adjacent top-level menus. */
export type MenubarContentProps<T extends ValidComponent = 'div'> = MenuContentProps<T>
/** Shared Menu surface with top-level left/right switching. Nested submenu back keys retain Menu's local close behavior. */
export function MenubarContent<T extends ValidComponent = 'div'>(
  props: MenubarContentProps<T>
): JSX.Element {
  const bar = useBar()
  const entry = useContext(EntryContext)
  const menu = useMenu('Menubar.Content')
  const rest = omit(props as Record<string, unknown>, 'children')
  const children = createMemo(() => props.children)
  return (
    <MenuContent<ValidComponent>
      {...spread(
        {
          attrs: {},
          on: {
            keydown(event: KeyboardEvent) {
              if (
                !entry ||
                event.defaultPrevented ||
                event.isComposing ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey
              )
                return
              if ((event.target as HTMLElement).closest('[role="menu"]') !== menu.content()) return
              if (!menu.parent && (event.key === 'ArrowLeft' || event.key === 'ArrowRight'))
                bar.move(entry, event)
              else if (
                event.target === menu.content() &&
                ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)
              ) {
                event.preventDefault()
                menu.change(true, ['ArrowUp', 'End'].includes(event.key) ? 'last' : 'first')
              }
            },
          },
        },
        { ...rest }
      )}
    >
      {children()}
    </MenuContent>
  )
}
