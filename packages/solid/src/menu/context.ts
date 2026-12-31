import type { menu } from '@xenon-ui/core/menu'
import { createContext, useContext } from 'solid-js'
import type { Presence } from '../internal/presence'
import type { LayerHandle } from '@xenon-ui/dom'
import type { PositioningAnchor } from '../positioning'

/** One locally rendered or detached trigger with live author metadata. */
export interface MenuTriggerEntry {
  /** Current button host, absent before ref attachment. */
  element?: HTMLElement
  /** Stable author or generated trigger ID. */
  id(): string
  /** Value provided to the root render callback when activated. */
  payload(): unknown
  /** Whether imperative and pointer activation are blocked. */
  disabled(): boolean
}

/** Stable registered menu-item identity and live typeahead/activation state. */
export interface MenuEntry {
  /** Rendered item host used for ordering and synchronous navigation focus. */
  el?: HTMLElement
  /** Current activation/typeahead exclusion flag; disabled entries remain arrow-navigation destinations. */
  disabled(): boolean
  /** Current searchable label; the core trims and locale-lowercases it for prefix matching. */
  text(): string
  /** Optional submenu opener stored by submenu items; the root navigation engine does not invoke it. */
  openSub?: () => void
}
/** Root/submenu state, focus helpers, registration, and delayed-close policies. */
export interface MenuContextValue {
  /** Current trigger-specific data. */
  payload(): unknown
  /** Increments when an open menu requests focus after switching its trigger or data. */
  focusRevision(): number
  /** Every mounted trigger is an inside branch, including inactive openers. */
  triggerElements(): HTMLElement[]
  /** Triggers of adjacent menus that switch from this one. They count as inside, so using one is not an outside dismissal. */
  siblingTriggers(): HTMLElement[]
  /** Register a possible opener. Removing the active trigger of an open menu requests closure. */
  registerTrigger(entry: MenuTriggerEntry): () => void
  /** Use a settled trigger as the default anchor when there is none. Rows that mount as an orphaned menu closes are skipped. */
  adoptTrigger(entry: MenuTriggerEntry): void
  /** Select an opener, its data, and optional initial edge. Same-trigger click can toggle. */
  activate(entry: MenuTriggerEntry, edge?: 'first' | 'last' | 'content', toggle?: boolean): void
  /** Whether this trigger owns the currently open popup. */
  activeTrigger(entry: MenuTriggerEntry): boolean
  /** Subscribe to snapshots before trigger/data replacement in an open menu. */
  beforeChange(listener: () => void): () => void
  /** Native layer identity, used when a submenu is portaled outside physical ancestry. */
  layer(): LayerHandle | undefined
  /** Publish the current hosting layer or clear it on cleanup. */
  setLayer(layer: LayerHandle | undefined): void
  /** Whether the root is a ContextMenu, which also closes on a right click outside. Submenus inherit it. */
  contextMenu: boolean
  /** Logical parent supplied by Menu.Sub; absent for an independent Menu root. */
  parent?: MenuContextValue
  /** Close registered child menus recursively without closing this menu. */
  resetChildren(): void
  /** Register a child reset callback for same-root reopening; caller owns cleanup. */
  registerSub(reset: () => void): () => void
  /** Effective visibility, gated by every parent before controlled/uncontrolled local state. */
  open(): boolean
  /** Requests visibility; opening an already-open menu focuses the requested edge without notifying. Closing clears typeahead. */
  change(open: boolean, edge?: 'first' | 'last' | 'content'): void
  /** Requests closure of this menu, setting focus-restoration intent for this request. Defaults to restoring. */
  close(restore?: boolean): void
  /** Requests closure recursively through parents, setting focus-restoration intent on each. Defaults to restoring. */
  closeAll(restore?: boolean): void
  /** Whether content release should attempt restoration; consumed by the hosting adapter. */
  restore(): boolean
  /** Own direction, then parent direction, then the trigger nearest dir attribute; defaults to ltr. */
  dir(): 'ltr' | 'rtl'
  /** Current core menu state/parts; server reads recompute directly. */
  engine(): ReturnType<typeof menu<MenuEntry>>
  /** Owned presence lifecycle used for mounted content and exit observation. */
  life: Presence
  /** Adds an entry in the DOM order of its host and returns idempotent removal. Caller owns cleanup. */
  register(entry: MenuEntry): () => void
  /** Re-reads the DOM order of the items, which keyed moves change without notice. Publishes only if it changed, so never call it from a tracked scope. */
  refresh(): void
  /** Sets active identity and synchronously focuses its host with preventScroll; undefined only clears active identity. */
  focus(entry?: MenuEntry): void
  /** Host at the requested first/last edge, including disabled entries; falls back to content if unavailable. Tracks the items but does not look for moved hosts; call {@link refresh} first. */
  initial(): HTMLElement | undefined
  /** Latest trigger host, used for direction inference and restoration. */
  trigger(): HTMLElement | undefined
  /** Geometry anchor, defaulting to the trigger. Context menus install a virtual point. */
  anchor(): PositioningAnchor | undefined
  /** Replace virtual geometry without changing the focus-restoration trigger. */
  setAnchor(anchor: PositioningAnchor | undefined): void
  /** Replaces the stored trigger host; there is no stack or clear operation. */
  setTrigger(el: HTMLElement): void
  /** Latest content host; retained until replaced. */
  content(): HTMLElement | undefined
  /** Records content for both direct access and presence exit-animation observation. */
  setContent(el: HTMLElement): void
  /** Reads directly on the client or allocates an SSR association marker for deferred finalization. */
  association(
    name: 'aria-controls' | 'aria-labelledby',
    read: () => string | undefined
  ): string | undefined
  /** Current trigger ID getter, otherwise the generated fallback. */
  triggerId(): string
  /** Current content ID getter, otherwise the generated fallback. */
  contentId(): string
  /** Installs an ID reader. Cleanup restores the generated fallback only if that reader still owns the slot. */
  setContentId(id: () => string): () => void
  /** Installs an ID reader. Cleanup restores the generated fallback only if that reader still owns the slot. */
  setTriggerId(id: () => string): () => void
  /** Cancels this hover-close timer and recursively cancels ancestor timers. */
  enter(): void
  /** Schedules local close after 200ms with restoration disabled; a later leave replaces the timer. */
  leave(): void
}
/** Nearest root or submenu context; null outside a provider. */
export const MenuContext = /* @__PURE__ */ createContext<MenuContextValue | null>(null)
/**
 * Reads the enclosing menu within the current Solid owner.
 * @param name - Part name included in the missing-provider error.
 * @throws If no Menu context is available.
 */
export function useMenu(name: string): MenuContextValue {
  const context = useContext(MenuContext)
  if (!context) throw new Error(`${name} must be rendered inside <Menu>`)
  return context
}
