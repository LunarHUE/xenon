/** An item’s element, or nothing before its ref runs or when a custom host drops the ref. */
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
