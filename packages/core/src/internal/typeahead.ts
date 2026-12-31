/** One typed character applied to an ordered list and the caller's search buffer. */
export interface TypeaheadOptions<T> {
  /** Candidates in search order. */
  items: readonly T[]
  /** Item the search starts from, matched by `indexOf`. */
  current: T | undefined
  /** Buffer before this key; undefined starts empty. */
  search: string | undefined
  /** Single printable character. The caller filters other keys and a leading space. */
  key: string
  /** Searchable text, trimmed and locale-lowercased here. Undefined never matches. */
  textValue: (item: T) => string | undefined
  /** Excludes an item from matching while keeping its position as a start point. */
  disabled?: (item: T) => boolean
}

/** Next buffer and the item it selects. */
export interface TypeaheadResult<T> {
  /** Previous buffer plus the locale-lowercased key, including repeated letters. */
  readonly search: string
  /** First matching item, or undefined. Each read runs the search. */
  readonly match: T | undefined
}

/**
 * Extends a typeahead buffer and finds the item it selects, wrapping at the end.
 * A buffer of one repeated letter searches for that letter from the item after
 * `current`. Any other buffer tries `current` first.
 *
 * @remarks
 * `match` is a getter so callers can report `search` before `textValue` or
 * `disabled` runs. Read it once, after that report. The caller owns event
 * cancellation, the idle timer, focus and commit.
 */
export function typeahead<T>(options: TypeaheadOptions<T>): TypeaheadResult<T> {
  const { items, current, key, textValue, disabled } = options
  const search = (options.search ?? '') + key.toLocaleLowerCase()
  return {
    search,
    get match() {
      const repeated = [...search].every((letter) => letter === search[0])
      const query = repeated ? search[0]! : search
      // An absent current item is -1, so a mixed buffer tries the last item before the first.
      const index = current === undefined ? -1 : items.indexOf(current)
      const start = index + (repeated ? 1 : 0) + items.length
      for (let offset = 0; offset < items.length; offset++) {
        const item = items[(start + offset) % items.length]
        if (item === undefined || disabled?.(item)) continue
        if (textValue(item)?.trim().toLocaleLowerCase().startsWith(query)) return item
      }
      return undefined
    },
  }
}
