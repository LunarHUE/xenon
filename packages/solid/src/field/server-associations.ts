import { serverAttributes } from '../internal/server-attributes'

/** Attribute names eligible for deferred serialization: ID references, roving tab stops, and collection state. */
export type Association =
  | 'id'
  | 'aria-label'
  | 'for'
  | 'aria-labelledby'
  | 'aria-describedby'
  | 'aria-controls'
  | 'aria-activedescendant'
  | 'tabindex'
  | 'aria-selected'
  | 'aria-disabled'
  | 'hidden'
  | 'data-active'
  | 'data-state'
  | 'data-selected'
  | 'data-disabled'
  | 'data-empty'

/** Creates one server-only association collector for a component render. */
export function serverAssociations() {
  return serverAttributes<Association>('field')
}
