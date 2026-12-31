/** Indexes items by key. The first item wins a duplicate key, matching `Array.find`. */
export function indexBy<T, K>(items: readonly T[], key: (item: T) => K): ReadonlyMap<K, T> {
  const index = new Map<K, T>()
  for (const item of items) {
    const itemKey = key(item)
    if (!index.has(itemKey)) index.set(itemKey, item)
  }
  return index
}
