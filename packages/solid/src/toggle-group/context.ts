import type { AnyPart } from '@xenon-ui/core'
import type { ToggleHost } from '@xenon-ui/core'
import { createContext, useContext } from 'solid-js'

import type { Registration } from '../internal/registration'

/** Plain item state published to the enclosing group. */
export interface ToggleGroupSnapshot {
  /** Unique selection key. */
  value: string
  /** Local disabled flag, separate from group disabled state. */
  disabled: boolean
  /** Core host semantics inferred from the item as prop. */
  host: ToggleHost
}

/** Stable identity and DOM target of a registered item, holding its last published state. */
export interface ToggleGroupEntry extends ToggleGroupSnapshot {
  /** Rendered host, assigned by the item ref before registration when available. */
  el: HTMLElement | null
}

/** Registration and reactive part access provided to group items. */
export interface ToggleGroupContextValue {
  /** Adds an item in DOM order. Updates keep its identity and position, and disposal removes that identity. Server output never reads the entries. */
  register: (
    entry: ToggleGroupEntry,
    snapshot: ToggleGroupSnapshot
  ) => Registration<ToggleGroupSnapshot>
  /** Computes current toggle/navigation attributes and handlers. Pass the item's own current state, which stands in until the entry registers. */
  part: (entry: ToggleGroupEntry, snapshot: ToggleGroupSnapshot) => AnyPart
  /** Current group-level disabled state; items OR this with their local flag. */
  disabled: () => boolean
}

/** Nearest group context, or null when no group provides it. */
export const ToggleGroupContext = /* @__PURE__ */ createContext<ToggleGroupContextValue | null>(
  null
)

/**
 * Reads the enclosing group for an item within its Solid owner.
 * @param name - Component name included in the missing-provider error.
 * @throws If no ToggleGroup context is available.
 */
export function useToggleGroup(name: string): ToggleGroupContextValue {
  const context = useContext(ToggleGroupContext)
  if (!context) throw new Error(`${name} must be rendered inside a <ToggleGroup>`)
  return context
}
