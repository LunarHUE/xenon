import type { AnyPart, PresenceStatus } from '@xenon-ui/core'
import { createContext, useContext } from 'solid-js'

import type { ClaimPartId } from '../internal/part-id'

/** Reactive disclosure parts and lifecycle services shared with descendant parts. */
export interface CollapsibleContextValue {
  /** Whether content should render: open, exiting, or force-mounted. */
  present(): boolean
  /** Current presence phase, initially settled for the starting open state. */
  status(): PresenceStatus
  /** Current native-button disclosure attributes and click handler. */
  trigger(): AnyPart
  /** Current content ID, state hooks, and presence attributes. */
  content(): AnyPart
  /** Records the content element for exit-animation observation; no detach callback is provided. */
  contentRef(el: HTMLElement): void
  /** Keeps the shared trigger ID equal to the author's; undefined restores the root-generated fallback. */
  claimTriggerId: ClaimPartId
  /** Keeps the shared content ID and trigger aria-controls equal to the author's; undefined restores the generated fallback. */
  claimContentId: ClaimPartId
}

/** Nullable context provided by the root; parts require a matching ancestor. */
export const CollapsibleContext = /* @__PURE__ */ createContext<CollapsibleContextValue | null>(
  null
)

/** Reads the nearest disclosure context or throws an error naming the consumer. */
export function useCollapsible(name: string): CollapsibleContextValue {
  const context = useContext(CollapsibleContext)
  if (!context) throw new Error(`${name} must be rendered inside a <Collapsible>`)
  return context
}
