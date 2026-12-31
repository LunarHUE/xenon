import { cleanup, render } from '@solidjs/testing-library'
import { For, OBSERVE, Show, createSignal, flush } from 'solid-js'
import { attribution } from 'solid-js/attribution'
import { afterEach, expect, test, vi } from 'vitest'
import { Listbox } from './listbox'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
}
function press(el: Element, key: string) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}

test('a changed value keeps the option, its focus and its position', async () => {
  const [value, setValue] = createSignal('b')
  const change = vi.fn()
  const view = render(() => (
    <Listbox onValueChange={change}>
      <Listbox.Item value="a">Apple</Listbox.Item>
      <Listbox.Item value={value()}>Banana</Listbox.Item>
      <Listbox.Item value="c">Cherry</Listbox.Item>
    </Listbox>
  ))
  await settle()
  const banana = view.getByText('Banana')
  banana.focus()
  flush()
  setValue('renamed')
  await settle()
  expect(view.getByText('Banana')).toBe(banana)
  expect(banana).toHaveFocus()
  press(banana, 'Enter')
  expect(change).toHaveBeenCalledExactlyOnceWith('renamed')
  press(banana, 'ArrowDown')
  expect(view.getByText('Cherry')).toHaveFocus()
  press(view.getByText('Cherry'), 'ArrowUp')
  expect(banana).toHaveFocus()
})

test('typeahead reads host text when it searches, unless textValue is set', async () => {
  const [text, setText] = createSignal('Banana')
  const [label, setLabel] = createSignal<string>()
  const view = render(() => (
    <Listbox>
      <Listbox.Item value="a">Apple</Listbox.Item>
      <Listbox.Item value="b" textValue={label()} data-testid="item">
        {text()}
      </Listbox.Item>
    </Listbox>
  ))
  await settle()
  vi.useFakeTimers()
  const apple = view.getByText('Apple')
  const finds = (key: string) => {
    apple.focus()
    flush()
    press(apple, key)
    vi.advanceTimersByTime(1000)
    flush()
    return document.activeElement === view.getByTestId('item')
  }
  expect(finds('b')).toBe(true)
  setText('Quince')
  flush()
  expect(finds('q')).toBe(true)
  setLabel('Zucchini')
  flush()
  expect(finds('z')).toBe(true)
  expect(finds('q')).toBe(false)
  vi.useRealTimers()
})

test('the first option of a repeated value wins until it is removed', async () => {
  const [first, setFirst] = createSignal(true)
  const view = render(() => (
    <Listbox>
      <Show when={first()}>
        <Listbox.Item value="same" disabled>
          One
        </Listbox.Item>
      </Show>
      <Listbox.Item value="same">Two</Listbox.Item>
    </Listbox>
  ))
  await settle()
  expect(view.getByText('Two')).toHaveAttribute('aria-disabled', 'true')
  setFirst(false)
  await settle()
  expect(view.getByText('Two')).not.toHaveAttribute('aria-disabled')
  view.getByText('Two').focus()
  expect(view.getByText('Two')).toHaveFocus()
})

test('option lookup grows linearly with the number of options', async () => {
  // Counts the entries that Array.prototype.find visits while every option recomputes.
  const measure = async (count: number) => {
    const [mode, setMode] = createSignal<'single' | 'multiple'>('single')
    const values = Array.from({ length: count }, (_, index) => `option ${index}`)
    const view = render(() => (
      <Listbox selectionMode={mode()}>
        <For each={values}>{(value) => <Listbox.Item value={value}>{value}</Listbox.Item>}</For>
      </Listbox>
    ))
    await settle()
    let scanned = 0
    const find = Array.prototype.find
    const finds = vi.spyOn(Array.prototype, 'find').mockImplementation(function (
      this: unknown[],
      match: (value: unknown, index: number, all: unknown[]) => unknown
    ) {
      return find.call(this, (value, index, all) => {
        scanned++
        return match(value, index, all)
      })
    })
    setMode('multiple')
    await settle()
    finds.mockRestore()
    expect(view.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true')
    view.unmount()
    return scanned
  }
  const small = await measure(40)
  const large = await measure(160)
  // Core still scans once per build for the selected option.
  expect(large).toBeLessThanOrEqual(small * 5 + 160)
})

test('an option renders a changed value once, with the root state', () => {
  // EFFECT_RELAY_TEAR comes from Solid's attribution engine, so this test turns it on.
  const stop = attribution.enable({ log: false })
  const [value, setValue] = createSignal('b')
  const view = render(() => (
    <Listbox id="plans">
      <Listbox.Item value="a">Apple</Listbox.Item>
      <Listbox.Item value={value()}>Banana</Listbox.Item>
    </Listbox>
  ))
  flush()
  const capture = OBSERVE!.diagnostics.capture()
  try {
    setValue('c')
    flush()
    expect(view.getByText('Banana')).toHaveAttribute('data-value', 'c')
  } finally {
    stop()
  }
  const tears = capture.stop().filter((event) => event.code === 'EFFECT_RELAY_TEAR')
  expect(tears.map((event) => event.message)).toEqual([])
})
