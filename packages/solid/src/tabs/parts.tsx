import type { AnyPart } from '@xenon-ui/core'
import type { NativeBooleanAttributes } from '../internal/host'
import { booleanAttribute, setRef } from '../internal/host'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import { createMemo, createSignal, isHydrating, omit, onSettled } from 'solid-js'

import { useTabs } from './context'
import type { TabEntry, TabSnapshot } from './context'
import { hasFocusable } from './focusable'
import { Button } from '../button'
import type { ButtonProps } from '../button'
import { spread } from '../spread'
import { createRegistration } from '../internal/registration'

/** Library-owned tablist ref. */
interface ListOwn {
  /** Receives the rendered list host. */
  ref?: unknown
}

/** Selection identity and disabled state for one tab. */
interface TabOwn {
  /** Unique string key shared with the associated panel. */
  value: string
  /** OR-combined with root disabled state to block button activation and skip keyboard destinations. Defaults to false; composite focus reporting is not gated. */
  disabled?: boolean
  /** Receives the tab host used for registration order and deferred focus. */
  ref?: unknown
}

/** Panel identity and the ref used for descendant probing. */
interface PanelOwn {
  /** Key matching its tab; keep stable while mounted because the observer captures it after settling. */
  value: string
  /** Receives the panel host inspected by the focusability observer. */
  ref?: unknown
}

/** Polymorphic tablist props; remaining attributes and handlers merge over the core part. */
export type TabsListProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof ListOwn, 'ref'> | 'as'
> &
  Omit<ListOwn, 'ref'> & {
    /** List host or forwarding component, defaulting to div. */
    as?: T
  }

/** Polymorphic tab props; an explicit host ID also becomes the panel's aria-labelledby. */
export type TabsTabProps<T extends ValidComponent = 'button'> = Omit<
  ComponentProps<T>,
  Exclude<keyof TabOwn, 'ref'> | 'as'
> &
  NativeBooleanAttributes<Omit<TabOwn, 'ref'>> & {
    /** Host forwarded to Button, defaulting to button; custom components must forward props/ref. */
    as?: T
  }

/** Polymorphic panel props; author attributes may override generated hidden/tabindex values. */
export type TabsPanelProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof PanelOwn, 'ref'> | 'as'
> &
  Omit<PanelOwn, 'ref'> & {
    /** Panel host or forwarding component, defaulting to div. */
    as?: T
  }

/** Attributes that trigger a new structural focusability probe; child-list changes are also observed. */
const WATCHED = ['contenteditable', 'disabled', 'href', 'tabindex', 'type']

/** Attributes computed from the root's selection and its registered tabs. */
const SELECTION = [
  'tabindex',
  'hidden',
  'aria-selected',
  'data-state',
  'data-selected',
  'data-disabled',
]

/**
 * Makes settling overwrite the selection and disabled state the server wrote.
 *
 * @remarks
 * Solid records attributes while hydrating without writing them, so a value the client
 * already had would leave a different server value in the DOM. Tabs register after
 * settling and may stream later than their panels, so the two can differ. Null matches
 * no settled value, which forces the write. Call it while creating the part.
 */
function createSelectionPart(read: () => AnyPart): () => AnyPart {
  const [hydrating, setHydrating] = createSignal(isHydrating())
  onSettled(() => {
    setHydrating(false)
  })
  return () => {
    const part = read()
    if (!hydrating()) return part
    const attrs: Record<string, unknown> = { ...part.attrs }
    for (const name of SELECTION) if (name in attrs) attrs[name] = null
    return { ...part, attrs: attrs as AnyPart['attrs'] }
  }
}

/**
 * Renders tablist role/orientation and resets the navigation target when focus leaves.
 * Author handlers run first; spread skips core only when defaultPrevented is true.
 * Native focusout is not cancelable, so preventDefault normally cannot suppress this handler.
 * @throws If rendered outside Tabs.
 */
export function TabsList<T extends ValidComponent = 'div'>(props: TabsListProps<T>): JSX.Element {
  const own = props as ListOwn & { as?: ValidComponent }
  const rest = omit(props as Record<string, unknown>, 'as', 'ref', 'children')
  const context = useTabs('Tabs.List')

  const content = createMemo(() => (props as { children?: JSX.Element }).children)
  const ref = (node: HTMLElement) => setRef(() => own.ref, node)

  const Host = dynamic(() => (own.as ?? 'div') as ValidComponent)
  return (
    <Host ref={ref} {...spread(context.listPart(), { ...rest })}>
      {content()}
    </Host>
  )
}

/**
 * Registers a tab and composes core navigation/selection with Button activation.
 *
 * @remarks
 * Registers during SSR and in the first client effect, republishes when its value,
 * disabled state or ID changes, and unregisters on disposal. Once registered, the host
 * renders that published state, so the tab and its panel change together. Author handlers
 * precede core handlers and can cancel navigation or selection. Disabled state is
 * inherited from the root and forwarded to Button after author-prop merging.
 * @throws If rendered outside Tabs.
 */
export function TabsTab<T extends ValidComponent = 'button'>(props: TabsTabProps<T>): JSX.Element {
  const own = props as TabOwn & { as?: ValidComponent; id?: string }
  const rest = omit(props as Record<string, unknown>, 'value', 'disabled', 'id', 'ref')
  const context = useTabs('Tabs.Tab')

  const read = (): TabSnapshot => ({
    value: own.value,
    disabled: booleanAttribute(own.disabled),
    id: own.id,
  })
  const entry: TabEntry = {
    el: null,
    registered: false,
    value: '',
    disabled: false,
    id: undefined,
  }

  const ref = (node: HTMLElement) => {
    entry.el = node
    setRef(() => own.ref, node)
  }

  createRegistration(read, (snapshot) => context.register(entry, snapshot))
  // The root's part follows the published state, so render from that too. Reading the
  // props as well would render each change twice, first against the root's old state.
  // Keeping the last value once registered stops the props from rerunning the host.
  const initial = createMemo<TabSnapshot | undefined>((last) => (entry.registered ? last : read()))
  const state = () => context.published(entry) ?? initial()!

  const part = createSelectionPart(() =>
    context.tabPart(state().value, typeof (own.as ?? 'button') === 'string')
  )
  const merged = () => {
    const out = spread(part(), { ...rest })
    const { id, disabled } = state()
    if (id !== undefined) out['id'] = id
    out['disabled'] = context.disabled() || disabled
    return out as unknown as ButtonProps
  }

  return <Button {...merged()} ref={ref} />
}

/**
 * Keeps a panel mounted and hides it while unselected, unless author props override hidden.
 *
 * @remarks
 * Claims any author ID during SSR and after client settling, when it also probes
 * descendants with {@link hasFocusable}. A selected panel gets tabindex=0 only when
 * that probe is false. A MutationObserver reruns it for child-list changes and WATCHED
 * attributes throughout the subtree, then disconnects on cleanup. It does not observe
 * layout, visibility changes, or shadow content. SSR starts without a probe result, so
 * a selected panel is served with tabindex=0 and hydration replaces it once probed.
 * The observer captures value at setup; use a stable panel value. ID claims and
 * cached probe results remain in the root after cleanup. Custom hosts must forward
 * props/ref for probing and associations to work.
 * @throws If rendered outside Tabs.
 */
export function TabsPanel<T extends ValidComponent = 'div'>(props: TabsPanelProps<T>): JSX.Element {
  const own = props as PanelOwn & { as?: ValidComponent; id?: string }
  const rest = omit(props as Record<string, unknown>, 'as', 'value', 'ref', 'children')
  const context = useTabs('Tabs.Panel')

  const content = createMemo(() => (props as { children?: JSX.Element }).children)
  const part = createSelectionPart(() =>
    context.panelPart(own.value, typeof (own.as ?? 'div') === 'string')
  )
  let el: HTMLElement | undefined
  const ref = (node: HTMLElement) => {
    el = node
    setRef(() => own.ref, node)
  }

  const claim = () => {
    if (own.id !== undefined) context.claimPanelId(own.value, own.id)
  }
  if (isServer) claim()

  onSettled(() => {
    claim()
    const node = el
    if (!node) return
    const value = own.value
    const probe = () => context.probePanel(value, hasFocusable(node))
    probe()
    const observer = new MutationObserver(probe)
    observer.observe(node, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: WATCHED,
    })
    return () => observer.disconnect()
  })

  const Host = dynamic(() => (own.as ?? 'div') as ValidComponent)
  return (
    <Host ref={ref} {...spread(part(), { ...rest })}>
      {content()}
    </Host>
  )
}
