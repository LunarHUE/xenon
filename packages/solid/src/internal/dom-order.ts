/** A registry entry whose host, once known, fixes its navigation position. */
interface Hosted {
  el: HTMLElement | null
}

/** Sorts entries by document position, leaving pairs without both hosts unchanged. */
export function byDomOrder(a: Hosted, b: Hosted): number {
  if (!a.el || !b.el) return 0
  const relation = a.el.compareDocumentPosition(b.el)
  if (relation & Node.DOCUMENT_POSITION_FOLLOWING) return -1
  if (relation & Node.DOCUMENT_POSITION_PRECEDING) return 1
  return 0
}

/**
 * Re-reads document order for entries whose hosts may have moved without remounting,
 * as keyed lists do. Returns undefined when the order is unchanged.
 */
export function reordered<T extends Hosted>(entries: readonly T[]): T[] | undefined {
  const sorted = [...entries].sort(byDomOrder)
  return sorted.some((entry, index) => entry !== entries[index]) ? sorted : undefined
}

/** An item's element, or nothing before its ref runs or when a custom host drops the ref. */
export type Host = Element | null | undefined

// Node's constants, which the server does not have.
const DISCONNECTED = 1
const PRECEDING = 2

/**
 * Returns `items` in the document order of their hosts, or undefined if they already are.
 *
 * @remarks
 * An ordered list costs one comparison per neighbouring pair and copies nothing. The result
 * is the same if applied twice, and never depends on how a browser orders separate trees:
 *
 * - An item without a host keeps its index, and the others are sorted around it.
 * - Only hosts in one tree can be compared. That is the tree of the first connected host, or of
 *   the first host if none is connected. Hosts elsewhere, such as in a removed subtree or
 *   another shadow root, are treated as missing.
 * - Items sharing one host keep their current order.
 */
export function inHostOrder<T>(items: Iterable<T>, host: (item: T) => Host): T[] | undefined {
  let last: Host
  let ordered = true
  for (const item of items) {
    const element = host(item)
    if (!element) continue
    if (last && last.compareDocumentPosition(element) & (DISCONNECTED | PRECEDING)) {
      ordered = false
      break
    }
    last = element
  }
  if (ordered) return undefined

  const before = [...items]
  const hosts = before.map(host)
  const tree = (hosts.find((element) => element?.isConnected) ?? hosts.find(Boolean))?.getRootNode()
  const placed = before
    .map((item, index) => ({ item, element: hosts[index], index }))
    .filter((entry): entry is typeof entry & { element: Element } =>
      Boolean(entry.element && entry.element.getRootNode() === tree)
    )
  const slots = placed.map(({ index }) => index)
  placed.sort((a, b) => {
    if (a.element === b.element) return 0
    return a.element.compareDocumentPosition(b.element) & PRECEDING ? 1 : -1
  })
  const after = [...before]
  placed.forEach(({ item }, position) => {
    after[slots[position]!] = item
  })
  return after.some((item, index) => item !== before[index]) ? after : undefined
}
