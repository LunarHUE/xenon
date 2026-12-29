import { hasEscapablePassLayer } from '@xenon-ui/dom/layer'

/** Whether to leave this Escape for the visible tooltip above the control handling it. */
export function escapeClosesTooltip(event: KeyboardEvent & { currentTarget: Element }): boolean {
  return event.key === 'Escape' && hasEscapablePassLayer(event.currentTarget.ownerDocument)
}
