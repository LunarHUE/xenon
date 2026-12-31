import { cleanup, render } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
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

test('a key after a keyed move navigates from the old stop in the new order', () => {
  const [keys, setKeys] = createSignal(['a', 'b', 'c'])
  render(() => (
    <Toolbar>
      <For each={keys()}>{(key) => <Toolbar.Button data-testid={key} />}</For>
    </Toolbar>
  ))
  flush()
  const nodes = ['a', 'b', 'c'].map(get)
  setKeys(['c', 'a', 'b'])
  flush()
  expect(['a', 'b', 'c'].map(get)).toEqual(nodes)
  // Nothing has been focused, so the stop is only the fallback to the first item.
  press(get('a'), 'x')
  expect(['c', 'a', 'b'].map((key) => get(key).getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])

  setKeys(['b', 'a', 'c'])
  flush()
  press(get('a'), 'ArrowRight')
  expect(get('c')).toHaveFocus()
})

test('a key uses focus from the same batch after a keyed move', () => {
  const [keys, setKeys] = createSignal(['a', 'b', 'c'])
  render(() => (
    <Toolbar>
      <For each={keys()}>{(key) => <Toolbar.Button data-testid={key} />}</For>
    </Toolbar>
  ))
  flush()
  setKeys(['b', 'c', 'a'])
  flush()
  get('c').focus()
  press(get('c'), 'ArrowRight')
  expect(get('a')).toHaveFocus()
})
