import { isServer } from '@solidjs/web'
import { createEffect, createOwner, onCleanup, runWithOwner, untrack } from 'solid-js'

/** One child's record in a parent's registry. The same record lasts for the child's lifetime. */
export interface Registration<T> {
  /** Replaces the published snapshot in place, keeping the record's identity and position. */
  update(snapshot: T): void
  /**
   * Removes this record. Match by identity, never by a published value, because a
   * replacement may already have claimed that value.
   */
  dispose(): void
}

/** Compares plain snapshots one level deep, so a rebuilt object with equal fields is equal. */
function sameSnapshot(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  const [left, right] = [a as Record<string, unknown>, b as Record<string, unknown>]
  const keys = Object.keys(left)
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && Object.is(left[key], right[key]))
  )
}

/**
 * Publishes a child's reactive inputs to its parent as plain snapshots.
 *
 * @remarks
 * Call once while creating the child. A parent must not call a child's prop getters
 * from its own computations: clearing an unkeyed `Show` reruns the parent before the
 * child is disposed, and the getter then reads a stale accessor. Here only an effect
 * owned by the child calls `read`, so Solid disposes it before such a read.
 *
 * - `read` must return plain values, with no accessors or getters over props. It runs
 *   before refs are attached, so take the element in `register` or `update` instead.
 * - On the client, `register` runs once in the child's first effect and `update` runs
 *   in later ones, only when `equals` reports a change. Neither tracks what it reads.
 * - `dispose` runs at most once, and only after `register`. It can run inside a parent
 *   computation, so signals it writes need `ownedWrite: true`.
 * - The server runs no effects. It calls `register` at once and never `update`, so the
 *   registry must use plain storage there. The server creates a matching owner
 *   to preserve the client effect’s hydration key.
 */
export function createRegistration<T>(
  read: () => T,
  register: (snapshot: T) => Registration<T>,
  equals: (previous: T, next: T) => boolean = sameSnapshot
): void {
  let current: { registration: Registration<T>; snapshot: T } | undefined
  onCleanup(() => {
    const last = current
    current = undefined
    last?.registration.dispose()
  })
  if (isServer) {
    // Compiled prop getters can create memos. Reading under an owner of its own takes the
    // one slot the client's effect takes, and keeps those memos out of the child's keys.
    const snapshot = runWithOwner(createOwner(), () => untrack(read))
    current = { registration: untrack(() => register(snapshot)), snapshot }
    return
  }
  createEffect(read, (snapshot) => {
    if (!current) {
      current = { registration: untrack(() => register(snapshot)), snapshot }
    } else if (!equals(current.snapshot, snapshot)) {
      const { registration } = current
      current.snapshot = snapshot
      untrack(() => registration.update(snapshot))
    }
  })
}
