import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test } from 'vitest'

import { Toolbar } from './toolbar'

afterEach(cleanup)

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const press = (el: HTMLElement, key: string) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}

test('navigation follows group, button and focusableWhenDisabled changes', () => {
  const [group, setGroup] = createSignal(false)
  const [focusable, setFocusable] = createSignal(false)
  render(() => (
    <Toolbar>
      <Toolbar.Button data-testid="first" />
      <Toolbar.Group disabled={group()}>
        <Toolbar.Button focusableWhenDisabled={focusable()} data-testid="item" />
      </Toolbar.Group>
      <Toolbar.Link href="#" data-testid="last" />
    </Toolbar>
  ))
  flush()
  const next = () => {
    get('first').focus()
    flush()
    press(get('first'), 'ArrowRight')
    return (document.activeElement as HTMLElement).dataset['testid']
  }
  expect(next()).toBe('item')
  setGroup(true)
  flush()
  expect(get('item')).toHaveAttribute('tabindex', '-1')
  expect(next()).toBe('last')
  setFocusable(true)
  flush()
  expect(next()).toBe('item')
  // The active item keeps the stop when it publishes again.
  setGroup(false)
  flush()
  expect(get('item')).toHaveAttribute('tabindex', '0')
  expect(get('first')).toHaveAttribute('tabindex', '-1')
})
