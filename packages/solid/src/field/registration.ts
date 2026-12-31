import { isServer } from '@solidjs/web'
import { createSignal } from 'solid-js'

import { createRegistration } from '../internal/registration'

/** Registers an ID with a Field context, which reads the ID through the given function. */
type RegisterId = (id: () => string, element?: HTMLElement) => () => void

/**
 * Registers a Field part's ID and keeps it current.
 *
 * @remarks
 * Field contexts accept a function so an entry keeps its position when its ID changes.
 * That function reads the last ID the part published, never the part's props, because
 * the Field can call it after the part's props have gone stale.
 *
 * @param register - Registry method on the enclosing Field context.
 * @param read - Current ID, tracked by the part.
 * @param element - Rendered host, read once at registration for DOM ordering.
 */
export function createIdRegistration(
  register: RegisterId,
  read: () => string,
  element?: () => HTMLElement | undefined
): void {
  // Streaming SSR resolves pending IDs when it finalizes the association.
  if (isServer) {
    createRegistration(
      () => null,
      () => ({ update() {}, dispose: register(read) })
    )
    return
  }
  createRegistration(read, (initial) => {
    const [id, setId] = createSignal(initial)
    // eslint-disable-next-line solid/reactivity -- The Field reads the ID in its own computations.
    return { update: (next) => void setId(next), dispose: register(id, element?.()) }
  })
}
