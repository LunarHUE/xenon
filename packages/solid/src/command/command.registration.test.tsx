import { cleanup, render } from '@solidjs/testing-library'
import { For, Show, createMemo, createSignal, createStore, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { useShortcuts } from '../shortcuts/shortcuts'
import { Command, useCommand } from './index'

afterEach(cleanup)
const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
}
function type(input: HTMLElement, value: string) {
  ;(input as HTMLInputElement).value = value
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  flush()
}
function press(input: HTMLElement, key: string) {
  input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}
const shown = (options: HTMLElement[]) =>
  options.filter((option) => !option.hidden).map((option) => option.textContent)

test('keywords rebuilt from palette state settle, and equal contents do not refilter', async () => {
  const [tick, setTick] = createSignal(0)
  const filter = vi.fn(() => 1)
  const reads = vi.fn()
  function Item() {
    const palette = useCommand()
    const keywords = () => {
      reads()
      return [`count ${palette.items().length}`, String(tick() > 9)]
    }
    return (
      <Command.Item value="alpha" keywords={keywords()}>
        Alpha
      </Command.Item>
    )
  }
  render(() => (
    <Command defaultQuery="a" filter={filter}>
      <Command.Input />
      <Command.List>
        <Item />
      </Command.List>
    </Command>
  ))
  await settle()
  expect(filter).toHaveBeenLastCalledWith(
    expect.objectContaining({ value: 'alpha', keywords: ['count 1', 'false'] }),
    'a'
  )
  filter.mockClear()
  reads.mockClear()
  setTick(1)
  await settle()
  expect(reads).toHaveBeenCalled()
  expect(filter).not.toHaveBeenCalled()
  setTick(10)
  await settle()
  expect(filter).toHaveBeenLastCalledWith(
    expect.objectContaining({ value: 'alpha', keywords: ['count 1', 'true'] }),
    'a'
  )
})

test('changing a store array of keywords in place refilters the item', async () => {
  const [state, setState] = createStore({ keywords: ['old'] })
  const view = render(() => (
    <Command>
      <Command.Input />
      <Command.List>
        <Command.Item value="alpha" keywords={state.keywords}>
          Alpha
        </Command.Item>
      </Command.List>
    </Command>
  ))
  await settle()
  type(view.getByRole('combobox'), 'fresh')
  expect(view.queryByRole('option')).toBeNull()
  setState((draft) => {
    draft.keywords[0] = 'fresh'
  })
  await settle()
  expect(view.getByRole('option')).toHaveTextContent('Alpha')
})

test('a changed value keeps its position, and a removed owner does not take a reused value', async () => {
  const [first, setFirst] = createSignal<string | undefined>('one')
  const [second, setSecond] = createSignal('two')
  const old = vi.fn()
  const current = vi.fn()
  const view = render(() => (
    <Command>
      <Command.Input />
      <Command.List>
        <Show when={first()}>
          {(value) => (
            <Command.Item value={value()} onSelect={old}>
              First
            </Command.Item>
          )}
        </Show>
        <Command.Item value={second()} onSelect={current}>
          Second
        </Command.Item>
        <Command.Item value="three">Third</Command.Item>
      </Command.List>
    </Command>
  ))
  await settle()
  const input = view.getByRole('combobox')
  const host = view.getByText('First')
  setFirst('renamed')
  await settle()
  expect(view.getByText('First')).toBe(host)
  press(input, 'Home')
  expect(input.getAttribute('aria-activedescendant')).toBe(host.id)
  // The removed item and its replacement change in one update.
  setFirst(undefined)
  setSecond('renamed')
  await settle()
  press(input, 'Home')
  press(input, 'Enter')
  expect(old).not.toHaveBeenCalled()
  expect(current).toHaveBeenCalledExactlyOnceWith('renamed', expect.anything())
})

test('removing a group with a reactive value removes its items', async () => {
  const [group, setGroup] = createSignal<{ id: string } | undefined>({ id: 'fruit' })
  const view = render(() => (
    <Command>
      <Command.Input />
      <Command.List>
        <Show when={group()}>
          <Command.Group value={group()!.id}>
            <Command.Item value="apple">Apple</Command.Item>
          </Command.Group>
        </Show>
        <Command.Item value="other">Other</Command.Item>
      </Command.List>
    </Command>
  ))
  await settle()
  setGroup({ id: 'renamed' })
  await settle()
  expect(shown(view.getAllByRole('option'))).toEqual(['Apple', 'Other'])
  setGroup(undefined)
  await settle()
  expect(shown(view.getAllByRole('option'))).toEqual(['Other'])
  setGroup({ id: 'again' })
  await settle()
  expect(shown(view.getAllByRole('option'))).toEqual(['Apple', 'Other'])
})

test('a shortcut list survives removing an item with a reactive disabled prop', async () => {
  const [item, setItem] = createSignal<{ off: boolean } | undefined>({ off: false })
  function Hints() {
    const shortcuts = useShortcuts()
    const names = createMemo(() => shortcuts.list().map((shortcut) => shortcut.description))
    return <output>{names().join()}</output>
  }
  const view = render(() => (
    <>
      <Hints />
      <Command>
        <Command.Input />
        <Command.List>
          <Show when={item()}>
            {(current) => (
              <Command.Item value="alpha" shortcut="Mod+J" disabled={current().off}>
                Alpha
              </Command.Item>
            )}
          </Show>
        </Command.List>
      </Command>
    </>
  ))
  await settle()
  view.getByRole('combobox').focus()
  await settle()
  const hints = view.container.querySelector('output')!
  expect(hints).toHaveTextContent('alpha')
  setItem({ off: true })
  await settle()
  expect(hints).toBeEmptyDOMElement()
  setItem({ off: false })
  await settle()
  expect(hints).toHaveTextContent('alpha')
  setItem(undefined)
  await settle()
  expect(view.queryByRole('option')).toBeNull()
  expect(hints).toBeEmptyDOMElement()
})

test('items swapping values in one update stay in DOM order', async () => {
  const [values, setValues] = createSignal(['a', 'b', 'c'])
  const view = render(() => (
    <Command>
      <Command.Input />
      <Command.List>
        <For each={[0, 1, 2]}>
          {(index) => <Command.Item value={values()[index]!}>{`Row ${index}`}</Command.Item>}
        </For>
      </Command.List>
    </Command>
  ))
  await settle()
  setValues(['c', 'b', 'a'])
  await settle()
  const input = view.getByRole('combobox')
  const active = () => document.getElementById(input.getAttribute('aria-activedescendant')!)
  press(input, 'Home')
  expect(active()).toHaveTextContent('Row 0')
  press(input, 'End')
  expect(active()).toHaveTextContent('Row 2')
})

test('renaming the controlled active item keeps scrolling on that item', async () => {
  const [value, setValue] = createSignal('before')
  const view = render(() => (
    <Command activeValue={value()}>
      <Command.Input />
      <Command.List>
        <Command.Item value="first">First</Command.Item>
        <Command.Item value={value()}>Target</Command.Item>
      </Command.List>
    </Command>
  ))
  await settle()
  const first = view.getByText('First')
  const target = view.getByText('Target')
  first.scrollIntoView = vi.fn()
  target.scrollIntoView = vi.fn()
  setValue('after')
  await settle()
  expect(view.getByRole('combobox')).toHaveAttribute('aria-activedescendant', target.id)
  expect(first.scrollIntoView).not.toHaveBeenCalled()
  expect(target.scrollIntoView).toHaveBeenCalledTimes(1)
})

test('data-driven items keep the given order for keys when rendered in another', async () => {
  const run = vi.fn()
  const data = [{ value: 'one' }, { value: 'two' }, { value: 'three' }]
  const view = render(() => (
    <Command items={data} onSelect={run}>
      <Command.Input />
      <Command.List>
        <Command.Item value="three">three</Command.Item>
        <Command.Item value="two">two</Command.Item>
        <Command.Item value="one">one</Command.Item>
      </Command.List>
    </Command>
  ))
  await settle()
  const input = view.getByRole('combobox')
  press(input, 'End')
  press(input, 'Enter')
  press(input, 'Home')
  press(input, 'Enter')
  expect(run.mock.calls.map(([value]) => value)).toEqual(['three', 'one'])
})

test('a key canceled by the input handler moves nothing after a reorder', async () => {
  const [values, setValues] = createSignal(['a', 'b', 'c'])
  const run = vi.fn()
  const change = vi.fn()
  const view = render(() => (
    <Command onSelect={run} onActiveChange={change}>
      <Command.Input onKeyDown={(event) => event.preventDefault()} />
      <Command.List>
        <For each={values()}>{(value) => <Command.Item value={value}>{value}</Command.Item>}</For>
      </Command.List>
    </Command>
  ))
  await settle()
  setValues(['c', 'b', 'a'])
  flush()
  const input = view.getByRole('combobox')
  press(input, 'Home')
  press(input, 'Enter')
  expect(change).not.toHaveBeenCalled()
  expect(run).not.toHaveBeenCalled()
})
