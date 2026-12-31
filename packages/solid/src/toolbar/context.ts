import type { AnyPart } from '@xenon-ui/core'
import { createContext, useContext } from 'solid-js'

import type { Registration } from '../internal/registration'

/** Plain navigation state an item publishes to its toolbar. */
export interface ToolbarSnapshot {
  /** Whether navigation skips this item, independent of an aria-disabled item that remains focusable. */
  excluded: boolean
}

/** Stable identity registered for one navigable toolbar item, holding its last published state. */
export interface ToolbarEntry extends ToolbarSnapshot {
  /** Forwarded host used for DOM ordering and focus; null before the ref arrives. */
  el: HTMLElement | null
}

/** Shared navigation registry and inherited policy for toolbar descendants. */
export interface ToolbarContextValue {
  /** Adds an entry and sorts current entries by DOM order. Updates keep its identity and position, and disposal removes that identity. The server stores nothing. */
  register: (entry: ToolbarEntry, snapshot: ToolbarSnapshot) => Registration<ToolbarSnapshot>
  /** Current tab index and composite key/focus handlers; excluded items get -1, and server or empty-registry output makes every other item tabbable. Pass the item's own current state, which it knows before registering. */
  part: (entry: ToolbarEntry, snapshot: ToolbarSnapshot) => AnyPart
  /** Resolved navigation axis, also used to infer separator orientation. */
  orientation: () => 'horizontal' | 'vertical'
  /** Inherited disabled state for buttons; links do not consume this flag. */
  disabled: () => boolean
}

/** Nearest toolbar or nested group policy; null outside a toolbar. */
export const ToolbarContext = /* @__PURE__ */ createContext<ToolbarContextValue | null>(null)

/**
 * Requires a toolbar provider in the current Solid owner.
 * @param name - Part name included in the missing-provider error.
 * @throws If no Toolbar context is available.
 */
export function useToolbar(name: string): ToolbarContextValue {
  const context = useContext(ToolbarContext)
  if (!context) throw new Error(`${name} must be rendered inside a <Toolbar>`)
  return context
}
