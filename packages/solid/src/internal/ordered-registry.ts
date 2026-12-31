import { isServer } from '@solidjs/web'
import { createMemo, createSignal, untrack } from 'solid-js'

import { inHostOrder } from './dom-order'
import type { Host } from './dom-order'
import type { Registration } from './registration'

/** Items registered by children, kept in the DOM order of their hosts. */
export interface OrderedRegistry<T> {
  /**
   * The published items, tracked. Like any signal, it keeps its committed value until the
   * batch flushes. On the server it reads the items registered so far.
   */
  entries: () => readonly T[]
  /**
   * The latest items, untracked, including changes made earlier in the same event. It places
   * new items but does not look for hosts that have moved. Each list is immutable, and the
   * same array comes back until something changes.
   */
  current: () => readonly T[]
  /**
   * Adds an item, normally from {@link createRegistration}. Each call is a separate record,
   * even for an equal item. `update` publishes every time, so an item mutated in place still
   * reaches readers, and checks the order again only if the host differs. `dispose` removes
   * this record alone, and both do nothing once it is gone.
   */
  register: (item: T) => Registration<T>
  /**
   * Re-reads the order of every host and returns {@link current}. Returns the same array and
   * publishes nothing if no host moved, so compare it with an earlier `current()` to tell.
   */
  refresh: () => readonly T[]
}

interface Entry<T> {
  item: T
  /** Host when the item was last registered or updated. */
  host: Host
}

/**
 * Keeps children's items in DOM order and publishes them once per flush.
 *
 * @remarks
 * Call once while creating the parent, on both the server and the client, because it takes a
 * hydration key. `host` returns an item's element. It is untracked and may return nothing
 * before the ref runs.
 *
 * Registering only records the item. The order is checked when someone next reads it, so
 * mounting many children costs one pass. {@link inHostOrder} documents where items without a
 * usable host go. Moving a host notifies nobody; call `refresh` before navigating, or use
 * `createOrderObserver`. Focus, the active item and disabled state belong to the caller.
 */
export function createOrderedRegistry<T>(host: (item: T) => Host): OrderedRegistry<T> {
  let records = new Set<Entry<T>>()
  /** Immutable copy of the items; undefined once a change makes it stale. */
  let list: readonly T[] | undefined = []
  let unplaced = false
  let version = 0
  // Children register and unregister inside owned computations.
  const [published, setPublished] = createSignal(version, { ownedWrite: true })

  const changed = () => {
    list = undefined
    if (!isServer) setPublished(++version)
  }
  /** Moves records into host order. Returns whether any of them moved. */
  const place = () => {
    unplaced = false
    if (isServer) return false
    const next = untrack(() => inHostOrder(records, (entry) => host(entry.item)))
    if (next) records = new Set(next)
    return next !== undefined
  }
  const current = () => {
    // Whatever set this also cleared the list, so there is nothing further to publish.
    if (unplaced) place()
    return (list ??= Array.from(records, (entry) => entry.item))
  }
  const committed = createMemo(() => {
    published()
    return current()
  })

  return {
    entries: isServer ? current : committed,
    current,
    register(item) {
      const entry: Entry<T> = { item, host: untrack(() => host(item)) }
      records.add(entry)
      unplaced = true
      changed()
      return {
        update(next) {
          if (!records.has(entry)) return
          entry.item = next
          const element = untrack(() => host(next))
          if (element !== entry.host) {
            entry.host = element
            unplaced = true
          }
          changed()
        },
        dispose() {
          if (records.delete(entry)) changed()
        },
      }
    },
    refresh() {
      if (place()) changed()
      return current()
    },
  }
}
