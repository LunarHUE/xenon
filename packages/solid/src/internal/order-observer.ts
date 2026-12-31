import { createEffect, untrack } from 'solid-js'

/**
 * Calls `refresh` after elements are added, removed or moved anywhere under a collection's root.
 *
 * @remarks
 * Call once while creating the collection, on both the server and the client. Keyed lists move
 * hosts without rerunning their children, so no registration reports the move. One observer
 * covers the whole collection.
 *
 * - `root` must be reactive, such as a signal its ref writes with `ownedWrite: true`. The
 *   observer connects once a root exists, follows a replacement, and disconnects on disposal.
 * - `refresh` also runs on every connection, for moves made while nothing was observed. It is
 *   untracked. Pass a registry's `refresh`, or a wrapper that pins the active item first.
 * - Mutation callbacks run in a microtask. A handler that needs the order in the same event
 *   must still call `refresh` itself.
 */
export function createOrderObserver(
  root: () => Node | null | undefined,
  refresh: () => void
): void {
  createEffect(root, (node) => {
    if (!node) return
    const observer = new MutationObserver(() => refresh())
    observer.observe(node, { childList: true, subtree: true })
    untrack(refresh)
    return () => observer.disconnect()
  })
}
