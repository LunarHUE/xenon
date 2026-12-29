import { createEffect, untrack } from 'solid-js'

/**
 * Close a popup that disabled or readonly just hid, so clearing the block does not
 * reopen it. A popup that mounts blocked was never visible and keeps its state.
 *
 * @param open - Effective visibility, false while blocked.
 * @param requested - Controlled or internal open state, ignoring the block.
 * @param close - Clears internal state and reports the close. Runs once per block.
 */
export function createBlockedClose(
  open: () => boolean,
  requested: () => boolean,
  close: () => void
): void {
  let wasOpen = untrack(open)
  createEffect(
    () => ({ open: open(), requested: requested() }),
    (next) => {
      const blocked = wasOpen && !next.open && next.requested
      wasOpen = next.open
      if (blocked) untrack(close)
    }
  )
}
