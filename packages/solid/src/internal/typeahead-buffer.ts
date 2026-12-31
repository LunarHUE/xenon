import { createSignal, onCleanup } from 'solid-js'

/** Idle time after the last search request before the buffer clears. */
const idle = 700

/** Search text retained between typeahead keystrokes. */
export interface TypeaheadBuffer {
  /** Current search, or an empty string when idle. Tracked. */
  search(): string
  /** Stores a core search request and restarts the idle timeout. */
  update(next: string): void
  /** Clears the search and cancels the timeout, as when a popup closes. */
  reset(): void
}

/**
 * Owns the search text and idle timeout for one collection. Matching, event
 * filtering and the resulting focus or selection stay with the caller. Disposing
 * the calling owner cancels the timeout.
 */
export function createTypeaheadBuffer(): TypeaheadBuffer {
  const [search, setSearch] = createSignal('')
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))
  return {
    search,
    update(next) {
      setSearch(next)
      clearTimeout(timer)
      timer = setTimeout(() => setSearch(''), idle)
    },
    reset() {
      clearTimeout(timer)
      setSearch('')
    },
  }
}
