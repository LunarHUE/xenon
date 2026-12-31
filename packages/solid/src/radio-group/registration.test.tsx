import { fireEvent, render } from '@solidjs/testing-library'
import { Match, Show, Switch, createSignal, flush } from 'solid-js'
import { expect, test, vi } from 'vitest'

import { RadioGroup } from './index'

const press = (el: Element, key: string) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}

test('arrows follow live values and disabled flags in the original order', () => {
  const [item, setItem] = createSignal<{ value: string | number; off?: boolean } | undefined>({
    value: 'one',
  })
  const change = vi.fn()
  const { getByTestId } = render(() => (
    <RadioGroup onValueChange={change}>
      <RadioGroup.Item as="button" value="first" data-testid="first" />
      <Show when={item()}>
        <RadioGroup.Item
          as="button"
          value={item()!.value}
          disabled={item()!.off}
          data-testid="item"
        />
      </Show>
      <RadioGroup.Item as="button" value="last" data-testid="last" />
    </RadioGroup>
  ))
  const move = (target: string, value: string | number) => {
    getByTestId('first').focus()
    press(getByTestId('first'), 'ArrowDown')
    expect(document.activeElement).toBe(getByTestId(target))
    expect(change).toHaveBeenLastCalledWith(value)
  }
  flush()
  move('item', 'one')
  setItem({ value: 2 })
  flush()
  move('item', 2)
  setItem({ value: 2, off: true })
  flush()
  move('last', 'last')
  setItem({ value: 'three' })
  flush()
  move('item', 'three')
  setItem(undefined)
  flush()
  move('last', 'last')
})

test('swapped values keep each item in place', () => {
  const [swapped, setSwapped] = createSignal(false)
  const { getByTestId } = render(() => (
    <RadioGroup value="a">
      <RadioGroup.Item as="button" value={swapped() ? 'b' : 'a'} data-testid="one" />
      <RadioGroup.Item as="button" value={swapped() ? 'a' : 'b'} data-testid="two" disabled />
    </RadioGroup>
  ))
  flush()
  expect(getByTestId('one')).toHaveAttribute('aria-checked', 'true')
  setSwapped(true)
  flush()
  expect(getByTestId('two')).toHaveAttribute('aria-checked', 'true')
  expect(getByTestId('two')).toBeDisabled()
  expect(getByTestId('one')).toBeEnabled()
  expect(getByTestId('one')).toHaveAttribute('tabindex', '0')
})

test('a replacement with the same value survives cleanup of the item it replaced', () => {
  const [first, setFirst] = createSignal(true)
  const { getByTestId } = render(() => (
    <RadioGroup>
      <RadioGroup.Item as="button" value="start" data-testid="start" />
      <Switch>
        <Match when={first()}>
          <RadioGroup.Item as="button" value="same" />
        </Match>
        <Match when={!first()}>
          <RadioGroup.Item as="button" value="same" data-testid="new" />
        </Match>
      </Switch>
    </RadioGroup>
  ))
  flush()
  setFirst(false)
  flush()
  getByTestId('start').focus()
  press(getByTestId('start'), 'ArrowDown')
  expect(document.activeElement).toBe(getByTestId('new'))
})

test.each([undefined, 'button'] as const)(
  'renaming the chosen value while handling its change keeps it checked (as=%s)',
  async (as) => {
    const [name, setName] = createSignal('draft')
    const [value, setValue] = createSignal('other')
    const { container, getByTestId } = render(() => (
      <RadioGroup
        name="plan"
        value={value()}
        onValueChange={() => {
          setName('saved')
          setValue('saved')
        }}
      >
        <RadioGroup.Item as={as as 'input'} value={name()} data-testid="item" />
        <RadioGroup.Item as={as as 'input'} value="other" />
      </RadioGroup>
    ))
    flush()
    fireEvent.click(getByTestId('item'))
    flush()
    await Promise.resolve()
    flush()
    const inputs = [...container.querySelectorAll<HTMLInputElement>('input')]
    expect(inputs.map((input) => [input.value, input.checked])).toEqual([
      ['saved', true],
      ['other', false],
    ])
  }
)
