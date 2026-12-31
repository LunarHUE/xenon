import type { MenuOptions } from '@xenon-ui/core/menu'
import { menu } from '@xenon-ui/core/menu'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { serverAssociations } from '../field/server-associations'
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import { createPresence } from '../internal/presence'
import { MenuContext } from './context'
import type { MenuContextValue, MenuEntry, MenuTriggerEntry } from './context'
import { attachOverlayHandle, createOverlayHandle } from '../internal/overlay-handle'
import type { OverlayHandle } from '../internal/overlay-handle'
import { renderChildren } from '../internal/render-children'
import { createOrderedRegistry } from '../internal/ordered-registry'
import { createTypeaheadBuffer } from '../internal/typeahead-buffer'
import type { LayerHandle } from '@xenon-ui/dom'
import type { PositioningAnchor } from '../positioning'

/** Connects detached menu triggers and imperative requests to one mounted root. */
export type MenuHandle<Payload = unknown> = OverlayHandle<Payload, MenuContextValue>
/**
 * Create a typed handle for one mounted menu Root. Detached commands are ignored
 * without queuing. Opening requires an enabled registered trigger host;
 * openWithPayload uses the active or first registered trigger and preserves the
 * supplied data. Visibility requests still follow the Root's controlled policy.
 */
export function createMenuHandle<Payload = unknown>(): MenuHandle<Payload> {
  return createOverlayHandle<Payload, MenuContextValue>()
}
/** Live root render state. Read properties in JSX to retain Solid reactivity. */
export interface MenuRenderState<Payload = unknown> {
  /** Effective popup visibility. */
  readonly open: boolean
  /** Active opener ID. */
  readonly triggerId: string
  /** Active trigger's data or an imperative payload. */
  readonly payload: Payload | undefined
}

/** Shared logical root/submenu props; neither component renders a wrapper host. */
export interface MenuProps<Payload = unknown> extends Pick<
  MenuOptions<unknown>,
  'open' | 'loop' | 'dir'
> {
  /** Static menu parts or a callback receiving live open, triggerId, and payload getters. Read callback state within JSX. */
  children?: JSX.Element | ((state: MenuRenderState<Payload>) => JSX.Element)
  /** Shares this root with detached triggers. One root may attach at a time. */
  handle?: MenuHandle<Payload>
  /** Controlled local visibility when defined; undefined uses internal state. Submenus also require their parent to be open. */
  open?: MenuOptions<unknown>['open']
  /** Initial uncontrolled local visibility, defaulting to false; subsequent changes are ignored. */
  defaultOpen?: MenuOptions<unknown>['open']
  /** Reports changed effective visibility requests after updating uncontrolled state. Initialization and parent-driven closure are silent. */
  onOpenChange?: (open: boolean) => void
  /** Keep content present after closing; defaults to false. Does not keep the hosting session active after exit. */
  forceMount?: boolean
  /** Own submenu-key direction, otherwise inherited from parent or nearest trigger dir attribute; defaults to ltr. */
  dir?: MenuOptions<unknown>['dir']
}
/**
 * Provides an independent menu state and association scope without a wrapper element.
 * Controlled mode is determined from open on each read. Presence and timers belong
 * to this owner; rendering, hosting, and item behavior are supplied by child parts.
 */
export function MenuRoot<Payload = unknown>(props: MenuProps<Payload>): JSX.Element {
  return createMenu(props)
}
/**
 * Provides submenu state linked to the nearest menu. Effective visibility is gated
 * by the parent. On the client, parent closure resets internal local open state
 * without a callback; a controlled true prop can reopen when its parent reopens.
 * @throws If rendered outside a Menu provider.
 */
export function MenuSub<Payload = unknown>(props: MenuProps<Payload>): JSX.Element {
  const parent = useContext(MenuContext)
  if (!parent) throw new Error('Menu.Sub must be rendered inside <Menu>')
  return createMenu(props, parent)
}
/**
 * Owns selection-independent active identity, registration order, presence, and timers.
 *
 * @remarks
 * Core typeahead requests restart a 700ms buffer timeout. Hover leave closes this
 * menu after 200ms without restoration; entering it cancels timers up the parent
 * chain. Owner cleanup cancels both timers. Navigation focus is synchronous and
 * includes disabled entries; typeahead skips disabled matches.
 * ID-reader slots use latest-owner cleanup rather than a stack of prior claims.
 * Server association markers finalize after descendant serialization, while client
 * changes publish a revision. This provider itself neither restores focus nor
 * installs dismissal listeners; content consumes the shared policies.
 */
export function createMenu<Payload>(
  props: MenuProps<Payload>,
  parent?: MenuContextValue,
  contextMenu = parent?.contextMenu ?? false
): JSX.Element {
  const base = createUniqueId()
  const [internal, setInternal] = createSignal(untrack(() => props.defaultOpen ?? false))
  const [trigger, setTrigger] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [anchor, setAnchor] = createSignal<PositioningAnchor | undefined>(undefined, {
    ownedWrite: true,
  })
  const [payload, setPayload] = createSignal<unknown>()
  const [selectedTrigger, setSelectedTrigger] = createSignal<MenuTriggerEntry | undefined>(
    undefined,
    {
      ownedWrite: true,
    }
  )
  /** The active trigger unmounted while open. No other trigger inherits the popup until it reopens. */
  const [orphaned, setOrphaned] = createSignal(false, { ownedWrite: true })
  const [layer, setLayer] = createSignal<LayerHandle | undefined>(undefined, { ownedWrite: true })
  let triggers: MenuTriggerEntry[] = []
  const listeners = new Set<() => void>()
  const submenus = new Set<() => void>()
  const [content, setContent] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const items = createOrderedRegistry<MenuEntry>((entry) => entry.el)
  const [active, setActive] = createSignal<MenuEntry>()
  const typeahead = createTypeaheadBuffer()
  const [restore, setRestore] = createSignal(true)
  const [focusRevision, setFocusRevision] = createSignal(0)
  const [revision, setRevision] = createSignal(0, { ownedWrite: true })
  let version = 0
  let triggerRead = () => `${base}-trigger`
  let contentRead = () => `${base}-content`
  const currentTrigger = () => selectedTrigger() ?? (orphaned() ? undefined : triggers[0])
  const triggerId = () => {
    revision()
    return currentTrigger()?.id() ?? triggerRead()
  }
  const contentId = () => {
    revision()
    return contentRead()
  }
  const associations = isServer ? serverAssociations() : undefined
  /** Requested opening edge, retained for the content focus scope's initial target. */
  let edge: 'first' | 'last' | 'content' = 'first'
  let hoverTimer: ReturnType<typeof setTimeout> | undefined
  const open = () => (parent?.open() ?? true) && (props.open ?? internal())
  /** Stores active identity before focusing its current host without scrolling. */
  const focus = (entry?: MenuEntry) => {
    setActive(entry)
    entry?.el?.focus({ preventScroll: true })
  }
  /** Deduplicates against effective visibility; opening again focuses an edge, while closing resets search. */
  const change = (next: boolean, requested?: 'first' | 'last' | 'content') => {
    if (next) {
      edge = requested ?? 'first'
      if (edge === 'content') setActive(undefined)
      setRestore(true)
      if (untrack(open)) {
        if (edge === 'content') {
          focus()
          content()?.focus({ preventScroll: true })
        } else focus(items.refresh().at(edge === 'first' ? 0 : -1))
        return
      }
    } else {
      typeahead.reset()
    }
    if (untrack(open) === next) return
    // Reopening mid-exit keeps the existing focus scope, which never reapplies
    // its initial focus, so request the opening edge through the content effect.
    if (next && untrack(life.status) === 'exiting') setFocusRevision((value) => value + 1)
    if (props.open === undefined) setInternal(next)
    props.onOpenChange?.(next)
  }
  /** A controlled owner may ignore a request, so each one replaces the last one's restoration intent. */
  const close = (shouldRestore = true) => {
    setRestore(shouldRestore)
    change(false)
  }
  if (parent)
    createEffect(
      () => parent.open(),
      (value) => {
        if (!value && !isServer) setInternal(false)
      }
    )
  // Close from an effect, because onOpenChange may write app signals and Solid
  // rejects those writes in onCleanup.
  createEffect(orphaned, (lost) => {
    if (lost) change(false)
  })
  createEffect(open, (next) => {
    if (!next || !untrack(orphaned)) return
    setOrphaned(false)
    setTrigger(triggers[0]?.element)
  })
  const life = createPresence({ open, forceMount: () => props.forceMount ?? false })
  /** Builds core navigation and typeahead, renewing the buffer timeout on each search request. */
  const build = (ordered: readonly MenuEntry[], origin = active()) =>
    menu({
      open: open(),
      items: ordered,
      active: origin,
      loop: props.loop,
      ids: { trigger: triggerId(), content: contentId() },
      disabled: (entry: MenuEntry) => entry.disabled(),
      textValue: (entry: MenuEntry) => entry.text(),
      search: typeahead.search(),
      onActiveChange: focus,
      onOpenChange: change,
      onSearchChange: typeahead.update,
    })
  /** Navigate from the event target even if the old first item was focused only by default. */
  const compute = () => {
    const result = build(items.entries())
    const item = result.parts.item
    const onContent = edge === 'content'
    return {
      ...result,
      parts: {
        ...result.parts,
        item(entry: MenuEntry) {
          const part = item(entry)
          return {
            ...part,
            attrs: onContent
              ? {
                  ...part.attrs,
                  'data-highlighted': active() === entry ? '' : undefined,
                  tabindex: -1,
                }
              : part.attrs,
            on: {
              ...part.on,
              keydown(event: Parameters<NonNullable<typeof part.on.keydown>>[0]) {
                untrack(() => build(items.refresh(), entry).parts.item(entry).on.keydown?.(event))
              },
            },
          }
        },
      },
    }
  }
  const memo = createMemo(compute)
  const engine = isServer ? compute : memo
  const context: MenuContextValue = {
    payload,
    focusRevision,
    triggerElements() {
      revision()
      return triggers.flatMap((entry) => (entry.element ? [entry.element] : []))
    },
    layer,
    setLayer,
    siblingTriggers: () => parent?.siblingTriggers() ?? [],
    beforeChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    registerTrigger(entry) {
      triggers.push(entry)
      if (entry.element && !untrack(trigger)) setTrigger(entry.element)
      if (!isServer) setRevision(++version)
      return () => {
        const active = untrack(currentTrigger) === entry
        triggers = triggers.filter((other) => other !== entry)
        if (isServer) return
        if (active) {
          const lost = untrack(open)
          setSelectedTrigger(undefined)
          setAnchor(undefined)
          setOrphaned(lost)
          setTrigger(lost ? undefined : triggers[0]?.element)
        }
        setRevision(++version)
      }
    },
    adoptTrigger(entry) {
      if (!entry.element || untrack(trigger)) return
      if (untrack(orphaned) && (untrack(open) || triggers.length > 1)) return
      setOrphaned(false)
      setTrigger(entry.element)
    },
    activeTrigger: (entry) => currentTrigger() === entry,
    activate(entry, requested, toggle = false) {
      if (entry.disabled() || !entry.element) return
      const same = context.activeTrigger(entry)
      const wasOpen = untrack(open)
      if (wasOpen && (!same || entry.payload() !== untrack(payload)))
        for (const listener of listeners) listener()
      setOrphaned(false)
      setSelectedTrigger(entry)
      setTrigger(entry.element)
      setPayload(() => entry.payload())
      if (toggle && same && wasOpen) close()
      else {
        change(true, requested)
        if (wasOpen) setFocusRevision((value) => value + 1)
      }
    },
    contextMenu,
    parent,
    resetChildren() {
      for (const reset of submenus) reset()
    },
    registerSub(reset) {
      submenus.add(reset)
      return () => {
        submenus.delete(reset)
      }
    },
    open,
    change,
    close,
    restore,
    engine,
    life,
    trigger,
    anchor: () => anchor() ?? trigger(),
    setAnchor,
    setTrigger,
    content,
    dir: () =>
      props.dir ??
      parent?.dir() ??
      (trigger()?.closest('[dir]')?.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr'),
    closeAll(shouldRestore = true) {
      close(shouldRestore)
      parent?.closeAll(shouldRestore)
    },
    focus,
    initial() {
      if (edge === 'content') return content()
      // Tracks later registrations, while current() has an order refreshed in this same flush.
      items.entries()
      return items.current().at(edge === 'last' ? -1 : 0)?.el ?? content()
    },
    setContent(el) {
      life.ref(el)
      setContent(el)
    },
    triggerId,
    contentId,
    association: (name, read) => (associations ? associations.attribute(name, read) : read()),
    setContentId(read) {
      contentRead = read
      if (!isServer) setRevision(++version)
      return () => {
        if (contentRead === read) {
          contentRead = () => `${base}-content`
          if (!isServer) setRevision(++version)
        }
      }
    },
    setTriggerId(read) {
      triggerRead = read
      if (!isServer) setRevision(++version)
      return () => {
        if (triggerRead === read) {
          triggerRead = () => `${base}-trigger`
          if (!isServer) setRevision(++version)
        }
      }
    },
    register: (entry) => items.register(entry).dispose,
    refresh() {
      items.refresh()
    },
    enter() {
      clearTimeout(hoverTimer)
      parent?.enter()
    },
    leave() {
      clearTimeout(hoverTimer)
      hoverTimer = setTimeout(() => close(false), 200)
    },
  }
  if (parent)
    onCleanup(
      parent.registerSub(() =>
        untrack(() => {
          context.resetChildren()
          close(false)
        })
      )
    )
  onCleanup(() => clearTimeout(hoverTimer))
  const handle = untrack(() => props.handle)
  if (handle)
    onCleanup(
      attachOverlayHandle(handle, {
        context,
        readOpen: open,
        dispatch(command) {
          if (command.type === 'close') {
            context.closeAll()
            return
          }
          if (command.type === 'open') {
            const entry =
              command.triggerId === undefined
                ? (untrack(selectedTrigger) ?? triggers[0])
                : triggers.find((candidate) => candidate.id() === command.triggerId)
            if (entry) context.activate(entry)
            return
          }
          const entry = untrack(selectedTrigger) ?? triggers[0]
          if (!entry?.element || entry.disabled()) return
          if (untrack(open)) for (const listener of listeners) listener()
          setOrphaned(false)
          setSelectedTrigger(entry)
          setTrigger(entry.element)
          setPayload(() => command.payload)
          change(true)
        },
      })
    )
  const state: MenuRenderState<Payload> = {
    get open() {
      return open()
    },
    get triggerId() {
      return triggerId()
    },
    get payload() {
      return payload() as Payload | undefined
    },
  }
  const inner = createMemo(() => (
    <MenuContext value={context}>{renderChildren(props.children, state)}</MenuContext>
  ))
  const element = <>{inner()}</>
  return associations ? associations.finish(element) : element
}
