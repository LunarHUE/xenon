import { cleanup, render } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'

import { Tabs } from './tabs'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const tab = (value: string) => document.querySelector<HTMLElement>(`[data-tab="${value}"]`)!
/** Sends a key without flushing, as a handler that runs before the batch commits would see it. */
const send = (value: string, key: string) =>
  tab(value).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
const press = (value: string, key: string) => {
  send(value, key)
  flush()
}
const observed = async () => {
  await Promise.resolve()
  flush()
}
const selected = () =>
  [...document.querySelectorAll<HTMLElement>('[aria-selected="true"]')].map((el) => el.dataset.tab)
const stops = () =>
  [...document.querySelectorAll<HTMLElement>('[role="tab"][tabindex="0"]')].map(
    (el) => el.dataset.tab
  )

interface Options {
  value?: string
  defaultValue?: string
  disabled?: string
  activationMode?: 'manual' | 'automatic'
  onValueChange?: (value: string) => void
}
function mount(options: Options = {}) {
  const [keys, setKeys] = createSignal(['a', 'b', 'c'])
  const [disabled, setDisabled] = createSignal(options.disabled)
  render(() => (
    <Tabs
      value={options.value}
      defaultValue={options.defaultValue}
      activationMode={options.activationMode}
      onValueChange={options.onValueChange}
    >
      <Tabs.List>
        <For each={keys()}>
          {(key) => <Tabs.Tab value={key} data-tab={key} disabled={disabled() === key} />}
        </For>
      </Tabs.List>
    </Tabs>
  ))
  flush()
  return {
    setDisabled,
    /** Commits the DOM without yielding to a MutationObserver. */
    move(next: string[]) {
      setKeys(next)
      flush()
    },
  }
}

test('a key pressed before the observer runs follows moved tabs', () => {
  const { move } = mount({ defaultValue: 'a' })
  const nodes = ['a', 'b', 'c'].map(tab)
  tab('a').focus()
  flush()
  move(['b', 'a', 'c'])
  expect(['a', 'b', 'c'].map(tab)).toEqual(nodes)
  tab('a').focus()
  press('a', 'ArrowRight')
  expect(tab('c')).toHaveFocus()
  expect(selected()).toEqual(['c'])
  move(['c', 'b', 'a'])
  tab('c').focus()
  press('c', 'End')
  expect(tab('a')).toHaveFocus()
})

test('a key uses focus from the same batch as well as the new order', () => {
  const { move } = mount({ activationMode: 'manual' })
  move(['b', 'c', 'a'])
  tab('b').focus()
  send('b', 'ArrowRight')
  flush()
  expect(tab('c')).toHaveFocus()
  expect(selected()).toEqual(['a'])
})

test.each([
  ['unset', {}],
  ['unknown', { value: 'missing' }],
])('moving tabs keeps the tab shown for an %s selection', async (_name, options) => {
  const change = vi.fn()
  const { move, setDisabled } = mount({ ...options, onValueChange: change })
  expect(selected()).toEqual(['a'])
  for (const next of [
    ['c', 'a', 'b'],
    ['b', 'c', 'a'],
  ]) {
    move(next)
    await observed()
    expect(selected()).toEqual(['a'])
    expect(stops()).toEqual(['a'])
  }
  expect(change).not.toHaveBeenCalled()
  // The fallback is still not an explicit selection, so disabling it picks the first enabled tab.
  setDisabled('a')
  flush()
  expect(selected()).toEqual(['b'])
})

test('moving tabs keeps a focused stop that differs from the selection', async () => {
  mount({ defaultValue: 'c', disabled: 'c' })
  expect(stops()).toEqual(['a'])
  tab('a').focus()
  flush()
  tab('a').before(tab('b'))
  await observed()
  expect(tab('a')).toHaveFocus()
  expect(stops()).toEqual(['a'])
  expect(selected()).toEqual(['c'])
})

test('tabs share one order observer, and each panel keeps its own probe', async () => {
  const targets: Node[] = []
  const Native = globalThis.MutationObserver
  vi.stubGlobal(
    'MutationObserver',
    class extends Native {
      override observe(target: Node, options?: MutationObserverInit) {
        targets.push(target)
        super.observe(target, options)
      }
    }
  )
  const view = render(() => (
    <Tabs data-testid="root">
      <Tabs.List>
        <Tabs.Tab value="a" />
        <Tabs.Tab value="b" />
      </Tabs.List>
      <Tabs.Panel value="a" data-testid="panel" />
    </Tabs>
  ))
  flush()
  await observed()
  expect(targets).toHaveLength(2)
  expect(new Set(targets)).toEqual(new Set([view.getByTestId('root'), view.getByTestId('panel')]))
})

test('a replacement with the same value does not reclaim an old fallback selection', async () => {
  const { move } = mount()
  move(['c', 'a', 'b'])
  await observed()
  expect(selected()).toEqual(['a'])
  move(['c', 'b'])
  await observed()
  expect(selected()).toEqual(['c'])
  move(['c', 'b', 'a'])
  await observed()
  expect(selected()).toEqual(['c'])
})
