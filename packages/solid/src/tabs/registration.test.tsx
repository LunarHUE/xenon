import { cleanup, render } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, expect, test } from 'vitest'

import { Tabs } from './tabs'

afterEach(cleanup)

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const press = (el: HTMLElement, key: string) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}

test('a panel follows the value and ID its tab changes to', () => {
  const [tab, setTab] = createSignal({ value: 'one', id: 'first' })
  render(() => (
    <Tabs>
      <Tabs.List>
        <Tabs.Tab value={tab().value} id={tab().id} data-testid="tab" />
      </Tabs.List>
      <Tabs.Panel value="one" data-testid="one" />
      <Tabs.Panel value="two" data-testid="two" />
    </Tabs>
  ))
  flush()
  const node = get('tab')
  expect(get('one')).toHaveAttribute('aria-labelledby', 'first')

  setTab({ value: 'two', id: 'second' })
  flush()
  expect(get('tab')).toBe(node)
  expect(node).toHaveAttribute('id', 'second')
  expect(node).toHaveAttribute('aria-selected', 'true')
  expect(node).toHaveAttribute('aria-controls', get('two').id)
  expect(get('two')).toHaveAttribute('aria-labelledby', 'second')
  expect(get('two')).not.toHaveAttribute('hidden')
  expect(get('one')).toHaveAttribute('hidden')
  // The abandoned value no longer points at the tab.
  expect(get('one').getAttribute('aria-labelledby')).not.toBe('first')
})

test('a tab that replaces another under the same value keeps its own registration', () => {
  const [first, setFirst] = createSignal(true)
  render(() => (
    <Tabs defaultValue="same">
      <Tabs.List>
        <Tabs.Tab value="other" />
        <Show when={first()} fallback={<Tabs.Tab value="same" id="new" data-testid="new" />}>
          <Tabs.Tab value="same" id="old" />
        </Show>
      </Tabs.List>
      <Tabs.Panel value="same" data-testid="panel" />
    </Tabs>
  ))
  flush()
  setFirst(false)
  flush()
  expect(get('panel')).toHaveAttribute('aria-labelledby', 'new')
  expect(get('panel')).not.toHaveAttribute('hidden')
  expect(get('new')).toHaveAttribute('aria-selected', 'true')
})

test('keyboard navigation follows disabled changes on a tab and the root', () => {
  const [tab, setTab] = createSignal(false)
  const [root, setRoot] = createSignal(false)
  render(() => (
    <Tabs activationMode="manual" disabled={root()}>
      <Tabs.List>
        <Tabs.Tab value="a" data-testid="a" />
        <Tabs.Tab value="b" data-testid="b" disabled={tab()} />
        <Tabs.Tab value="c" data-testid="c" />
      </Tabs.List>
    </Tabs>
  ))
  flush()
  setTab(true)
  flush()
  get('a').focus()
  press(get('a'), 'ArrowRight')
  expect(get('c')).toHaveFocus()
  setTab(false)
  flush()
  press(get('c'), 'ArrowLeft')
  // The updated tab kept its place between its neighbours.
  expect(get('b')).toHaveFocus()
  setRoot(true)
  flush()
  for (const id of ['a', 'b', 'c']) expect(get(id)).toHaveAttribute('data-disabled', '')
})
