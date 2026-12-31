import { flush } from 'solid-js'

/** Lets registration effects and mutation observers run after an update. */
export async function settle() {
  for (let turn = 0; turn < 3; turn++) {
    flush()
    await new Promise((resolve) => setTimeout(resolve))
  }
  flush()
}

/** Sends a key to the focused element, as a user would. */
export function press(key: string) {
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  )
  flush()
}

export const focused = () => document.activeElement?.textContent

export const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((element) => element.textContent)

/**
 * Visits the looping collection matched by `selector`. Each direction takes one step per item,
 * so the last entry shows where navigation wraps. Typeahead starts at the first item in the DOM.
 */
export function walk(selector: string, forward: string, backward: string, letter: string) {
  const items = [...document.querySelectorAll<HTMLElement>(selector)]
  const steps = (key: string) =>
    items.map(() => {
      press(key)
      return focused()
    })
  press('Home')
  const home = focused()
  const next = steps(forward)
  press('End')
  const end = focused()
  const previous = steps(backward)
  items[0]!.focus()
  flush()
  press(letter)
  return { home, next, end, previous, typeahead: focused() }
}

/** The result `walk` should give for items in this DOM order. */
export function walked(order: string[], letter: string) {
  const reversed = order.toReversed()
  const rest = [...order.slice(1), order[0]!]
  return {
    home: order[0],
    next: rest,
    end: reversed[0],
    previous: [...reversed.slice(1), reversed[0]],
    typeahead: rest.find((label) => label.toLowerCase().startsWith(letter)),
  }
}
