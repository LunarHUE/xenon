import type { AnyPart } from '@xenon-ui/core'
import type { RadioItemHost, RadioValue } from '@xenon-ui/core'
import { createContext, useContext } from 'solid-js'

import type { Registration } from '../internal/registration'

/** Author-compatible tabindex; undefined leaves the attribute out. */
type TabIndex = AnyPart['attrs']['tabindex'] | string

/** Elements owned by one item. The object is the item's identity in the group. */
export interface RadioItemElements {
  /** Visible focus target; null until its ref runs. */
  el: HTMLElement | null
  /** Native radio or custom host's form mirror, when present. */
  input: HTMLInputElement | null
}

/** Plain item state the group reads, published by the item instead of read from its props. */
export interface RadioItemSnapshot {
  /** Item identity, preserving its string or number type. */
  value: RadioValue
  /** Disabled flag for this item alone. */
  disabled: boolean
}

/** Item record used for navigation and native checked-state repair. */
export interface RadioGroupEntry extends RadioItemSnapshot {
  elements: RadioItemElements
}

/** Host and item description supplied to the core part factory. */
export interface RadioItemRequest {
  /** Semantic host category chosen from the item's literal as prop. */
  host: RadioItemHost
  /** Item description IDs, placed before the group's IDs. */
  describedBy?: string
}

/** Reactive group services consumed by descendant radio items. */
export interface RadioGroupContextValue {
  /** Adds an item in DOM order. Updates keep its record and disposal removes only that record. */
  register: (
    elements: RadioItemElements,
    snapshot: RadioItemSnapshot
  ) => Registration<RadioItemSnapshot>
  /** Current attributes and handlers for an item. Custom-host keys use the DOM order at the event. */
  part: (value: RadioValue, request: RadioItemRequest) => AnyPart
  /**
   * Current tab stop for an item. During SSR native radios get none, because the browser
   * already gives a named group one stop, and element hosts get a marker that the root
   * resolves once every item has registered. Component hosts and items that stream after
   * the root always get a real value.
   */
  tabindex: (value: RadioValue, host: RadioItemHost, element: boolean) => TabIndex
  /** Current resolved selection; undefined means no selected value. */
  selected: () => RadioValue | undefined
  /** Current defaultValue, falling back to controlled value, for native defaultChecked. */
  fallback: () => RadioValue | undefined
  /** Author-supplied name only; omits the generated native grouping name. */
  name: () => string | undefined
  /** Current explicit form ID, or undefined for normal form ancestry. */
  form: () => string | undefined
  /** Resolved group required flag. */
  required: () => boolean
  /** Resolved group disabled flag, excluding individual item flags. */
  disabled: () => boolean
  /** True when the group is neither disabled nor readonly. */
  interactive: () => boolean
  /** Schedules all registered native radios and mirrors to match selection on settlement. */
  resync: () => void
}

/** Nullable provider shared by the group root and its items. */
export const RadioGroupContext = /* @__PURE__ */ createContext<RadioGroupContextValue | null>(null)

/** Reads the nearest group, throwing an error naming the consumer when absent. */
export function useRadioGroup(name: string): RadioGroupContextValue {
  const context = useContext(RadioGroupContext)
  if (!context) throw new Error(`${name} must be rendered inside a <RadioGroup>`)
  return context
}
