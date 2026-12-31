import { cleanup, render } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'

import { Listbox } from './listbox'
import type { ListboxProps, ListboxValue } from './listbox'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const option = (value: string) =>
  document.querySelector<HTMLElement>(`[role="option"][data-value="${value}"]`)!
const root = () => document.querySelector<HTMLElement>('[role="listbox"]')!
const press = (el: HTMLElement, key: string, init: KeyboardEventInit = {}) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
  flush()
}
const observed = async () => {
  await Promise.resolve()
  flush()
}
const highlighted = () =>
  [...document.querySelectorAll<HTMLElement>('[data-highlighted]')].map((el) => el.dataset.value)

function mount(props: Partial<ListboxProps> = {}) {
  const [keys, setKeys] = createSignal(['a', 'b', 'c'])
  render(() => (
    <Listbox aria-label="Letters" {...props}>
      <For each={keys()}>
        {(key) => (
          <Listbox.Item value={key} textValue={`item ${key}`}>
            {key}
          </Listbox.Item>
        )}
      </For>
    </Listbox>
  ))
  flush()
  /** Commits the DOM without yielding to a MutationObserver. */
  return (next: string[]) => {
    setKeys(next)
    flush()
  }
}

test('a key pressed before the observer runs follows moved options', () => {
  const move = mount()
  const nodes = ['a', 'b', 'c'].map(option)
  move(['b', 'a', 'c'])
  expect(['a', 'b', 'c'].map(option)).toEqual(nodes)
  option('a').focus()
  press(option('a'), 'ArrowDown')
  expect(option('c')).toHaveFocus()
  move(['c', 'b', 'a'])
  option('c').focus()
  press(option('c'), 'End')
  expect(option('a')).toHaveFocus()
  move(['a', 'c', 'b'])
  option('a').focus()
  press(option('a'), 'i')
  expect(option('c')).toHaveFocus()
})

test('virtual focus navigates from the active option in the new order', () => {
  const move = mount({ virtualFocus: true })
  root().focus()
  flush()
  move(['b', 'a', 'c'])
  press(root(), 'ArrowDown')
  expect(highlighted()).toEqual(['c'])
  expect(root()).toHaveAttribute('aria-activedescendant', option('c').id)
  expect(root()).toHaveFocus()
})

test('ranges selected in the same turn as a move use the new order', () => {
  const change = vi.fn()
  const move = mount({ selectionMode: 'multiple', onValueChange: change })
  option('a').click()
  flush()
  move(['a', 'c', 'b'])
  option('c').dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true })
  )
  flush()
  expect(change).toHaveBeenLastCalledWith(['a', 'c'])
  move(['c', 'b', 'a'])
  press(option('c'), 'a', { ctrlKey: true })
  expect(change).toHaveBeenLastCalledWith(['c', 'b', 'a'])
})

test.each([
  ['the first option', {}, 'a'],
  ['a selected option', { selectionMode: 'multiple', defaultValue: ['b', 'c'] }, 'b'],
] as const)('moving options keeps %s active by default', async (_name, props, active) => {
  const report = vi.fn()
  const change = vi.fn()
  const move = mount({
    ...(props as Partial<ListboxProps>),
    onActiveChange: report,
    onValueChange: change,
  })
  expect(highlighted()).toEqual([active])
  for (const next of [
    ['c', 'a', 'b'],
    ['c', 'b', 'a'],
  ]) {
    move(next)
    await observed()
    expect(highlighted()).toEqual([active])
    expect(option(active)).toHaveAttribute('tabindex', '0')
  }
  expect(report).not.toHaveBeenCalled()
  expect(change).not.toHaveBeenCalled()
})

test('a new selection becomes active after a move', async () => {
  const [value, setValue] = createSignal<string>()
  const [keys, setKeys] = createSignal(['a', 'b', 'c'])
  render(() => (
    <Listbox value={value()}>
      <For each={keys()}>{(key) => <Listbox.Item value={key}>{key}</Listbox.Item>}</For>
    </Listbox>
  ))
  flush()
  setKeys(['c', 'a', 'b'])
  flush()
  await observed()
  expect(highlighted()).toEqual(['a'])
  setValue('b')
  flush()
  expect(highlighted()).toEqual(['b'])
})

test('items data sets the order, and its options are not observed', async () => {
  const observe = vi.spyOn(MutationObserver.prototype, 'observe')
  const move = mount({ items: ['a', 'b', 'c'].map((value) => ({ value })) })
  await observed()
  expect(observe).not.toHaveBeenCalled()
  observe.mockRestore()
  move(['c', 'b', 'a'])
  await observed()
  option('a').focus()
  press(option('a'), 'ArrowDown')
  expect(option('b')).toHaveFocus()
})

test('a replacement with the same value does not reclaim an old fallback highlight', async () => {
  const move = mount()
  move(['c', 'a', 'b'])
  await observed()
  expect(highlighted()).toEqual(['a'])
  move(['c', 'b'])
  await observed()
  expect(highlighted()).toEqual(['c'])
  move(['c', 'b', 'a'])
  await observed()
  expect(highlighted()).toEqual(['c'])
})

/** Mounts options whose selection, request and disabled option can change. */
function control() {
  const [keys, setKeys] = createSignal(['a', 'b', 'c'])
  const [value, setValue] = createSignal<ListboxValue>()
  const [active, setActive] = createSignal<string>()
  const [disabled, setDisabled] = createSignal<string>()
  render(() => (
    <Listbox value={value()} activeValue={active()}>
      <For each={keys()}>
        {(key) => (
          <Listbox.Item value={key} disabled={disabled() === key}>
            {key}
          </Listbox.Item>
        )}
      </For>
    </Listbox>
  ))
  flush()
  return {
    setValue: (next: string | undefined) => setValue(next),
    setActive: (next: string | undefined) => setActive(next),
    setDisabled,
    move(next: string[]) {
      setKeys(next)
      flush()
    },
  }
}

test('disabling a kept fallback option discards it for good', async () => {
  const { move, setDisabled } = control()
  move(['c', 'a', 'b'])
  await observed()
  expect(highlighted()).toEqual(['a'])
  setDisabled('a')
  flush()
  expect(highlighted()).toEqual(['c'])
  setDisabled(undefined)
  flush()
  expect(highlighted()).toEqual(['c'])
  move(['b', 'c', 'a'])
  await observed()
  expect(highlighted()).toEqual(['c'])
})

test.each([
  ['the fallback option', ['c', 'b'], 'c'],
  ['another item', ['c', 'a'], 'a'],
])('removing %s while moving the rest', async (_name, next, expected) => {
  const { move } = control()
  move(next)
  await observed()
  expect(highlighted()).toEqual([expected])
  move([...next].reverse())
  await observed()
  expect(highlighted()).toEqual([expected])
})

test('a fallback option resolved after a removal is kept by later moves', async () => {
  const { move } = control()
  move(['b', 'c'])
  await observed()
  move(['c', 'b'])
  await observed()
  expect(highlighted()).toEqual(['b'])
})

test.each([
  ['selection', 'setValue', 'a'],
  ['selection', 'setValue', 'b'],
  ['request', 'setActive', 'a'],
  ['request', 'setActive', 'b'],
] as const)('a new %s (%s %s) discards the kept option', async (_name, set, value) => {
  const view = control()
  view.move(['c', 'a', 'b'])
  await observed()
  expect(highlighted()).toEqual(['a'])
  view[set](value)
  flush()
  expect(highlighted()).toEqual([value])
  view[set](undefined)
  flush()
  expect(highlighted()).toEqual(['c'])
})

test('a selection cleared in the same update as a move uses the new order', async () => {
  const { move, setValue } = control()
  setValue('b')
  flush()
  setValue(undefined)
  move(['c', 'a', 'b'])
  await observed()
  expect(highlighted()).toEqual(['c'])
})

test('a fallback that a removal and a move both resolve to is kept by later moves', async () => {
  const { move } = control()
  move(['a', 'b', 'c', 'd'])
  move(['b', 'd', 'c'])
  await observed()
  expect(highlighted()).toEqual(['b'])
  move(['d', 'c', 'b'])
  await observed()
  expect(highlighted()).toEqual(['b'])
})
