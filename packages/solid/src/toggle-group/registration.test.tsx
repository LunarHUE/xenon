import { cleanup, render } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'

import { ToggleGroup } from './toggle-group'

afterEach(cleanup)

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const press = (el: HTMLElement, key: string) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}

test('an item reports and shows the selection of its current value', () => {
  const change = vi.fn()
  const [value, setValue] = createSignal('one')
  render(() => (
    <ToggleGroup defaultValue="two" onValueChange={change}>
      <ToggleGroup.Item value="first" />
      <ToggleGroup.Item value={value()} data-testid="item" />
    </ToggleGroup>
  ))
  flush()
  const node = get('item')
  expect(node).toHaveAttribute('aria-pressed', 'false')
  setValue('two')
  flush()
  expect(get('item')).toBe(node)
  expect(node).toHaveAttribute('aria-pressed', 'true')
  node.click()
  flush()
  expect(change).toHaveBeenLastCalledWith(undefined)
  setValue('three')
  flush()
  node.click()
  flush()
  expect(change).toHaveBeenLastCalledWith('three')
})

test('disabled changes gate activation without moving the tab stop', () => {
  const change = vi.fn()
  const [disabled, setDisabled] = createSignal(false)
  render(() => (
    <ToggleGroup onValueChange={change}>
      <ToggleGroup.Item value="a" data-testid="a" />
      <ToggleGroup.Item value="b" disabled={disabled()} data-testid="b" />
    </ToggleGroup>
  ))
  flush()
  get('a').focus()
  press(get('a'), 'ArrowRight')
  setDisabled(true)
  flush()
  expect(get('b')).toHaveFocus()
  expect(get('b')).toHaveAttribute('tabindex', '0')
  expect(get('b')).toHaveAttribute('aria-disabled', 'true')
  get('b').click()
  expect(change).not.toHaveBeenCalled()
  setDisabled(false)
  flush()
  get('b').click()
  expect(change).toHaveBeenCalledExactlyOnceWith('b')
})

test('an updated item still follows a keyed reorder', () => {
  const [suffix, setSuffix] = createSignal('')
  const [keys, setKeys] = createSignal(['a', 'b', 'c'])
  render(() => (
    <ToggleGroup>
      <For each={keys()}>
        {(key) => <ToggleGroup.Item value={key + suffix()} data-testid={key} />}
      </For>
    </ToggleGroup>
  ))
  flush()
  setSuffix('!')
  flush()
  setKeys(['c', 'a', 'b'])
  flush()
  get('c').focus()
  flush()
  press(get('c'), 'ArrowRight')
  expect(get('a')).toHaveFocus()
})
