// Combobox and Select map option values to author IDs for aria-activedescendant (#102, #199).
// vitest-setup.ts also fails any test here that logs STRICT_READ_UNTRACKED.
import { cleanup, render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { createSignal, flush, For, Match, OBSERVE, Show, Switch } from 'solid-js'
import { afterEach, describe, expect, test } from 'vitest'
import { Combobox } from '../combobox'
import { Select } from '../select'

afterEach(cleanup)

type Option = { value: string; label: string }
type Item = (props: { value: string; id?: string; children?: JSX.Element }) => JSX.Element
const items: Option[] = [
  { value: 'a', label: 'Apple' },
  { value: 'b', label: 'Banana' },
  { value: 'c', label: 'Cherry' },
]
const parts: Record<
  string,
  { Item: Item; Root: (props: { children: JSX.Element }) => JSX.Element }
> = {
  Combobox: {
    Item: Combobox.Item,
    Root: (props) => (
      <Combobox items={items}>
        <Combobox.Input />
        <Combobox.Positioner>
          <Combobox.Content>{props.children}</Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    ),
  },
  Select: {
    Item: Select.Item as Item,
    Root: (props) => (
      <Select items={items}>
        <Select.Trigger />
        <Select.Positioner>
          <Select.Content>{props.children}</Select.Content>
        </Select.Positioner>
      </Select>
    ),
  },
}

const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
}
const control = () => document.querySelector('[role="combobox"]')!
const press = (key: string) => {
  control().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}
/** Highlights each option in root order and returns the ID of the element each one references. */
const highlights = () => {
  if (control().getAttribute('aria-expanded') !== 'true') press('ArrowDown')
  return items.map((_, index) => {
    press('Home')
    // Combobox leaves Home to the text field and drops the highlight.
    if (!control().hasAttribute('aria-activedescendant')) press('ArrowDown')
    for (let step = 0; step < index; step++) press('ArrowDown')
    return document.getElementById(control().getAttribute('aria-activedescendant') ?? '')?.id
  })
}
const strictReads = async (ui: () => JSX.Element) => {
  const capture = OBSERVE!.diagnostics.capture()
  render(ui)
  await settle()
  press('ArrowDown')
  await settle()
  return capture.stop().filter((event) => event.code === 'STRICT_READ_UNTRACKED').length
}

describe.each(Object.keys(parts))('%s option IDs', (name) => {
  const { Item, Root } = parts[name]!

  test('a custom ID follows its option to a new value', async () => {
    const [option, setOption] = createSignal<Option | undefined>(items[1])
    render(() => (
      <Root>
        <Item value="a" id="row-a" />
        <Show when={option()}>{(o) => <Item value={o().value} id="custom" />}</Show>
      </Root>
    ))
    await settle()
    expect(highlights()[1]).toBe('custom')
    setOption(items[2])
    await settle()
    // No option renders the old value now, so highlighting it must not reference this one.
    expect(highlights()).toEqual(['row-a', undefined, 'custom'])
  })

  test('value and ID change together', async () => {
    const [option, setOption] = createSignal<Option | undefined>(items[1])
    render(() => (
      <Root>
        <Item value="a" />
        <Show when={option()}>{(o) => <Item value={o().value} id={`row-${o().value}`} />}</Show>
      </Root>
    ))
    await settle()
    expect(highlights()[1]).toBe('row-b')
    setOption(items[2])
    await settle()
    expect(highlights()[2]).toBe('row-c')
    setOption(items[1])
    await settle()
    expect(highlights()[1]).toBe('row-b')
  })

  test('options that swap values keep both custom IDs', async () => {
    const [swapped, setSwapped] = createSignal(false)
    render(() => (
      <Root>
        <Item value={swapped() ? 'b' : 'a'} id="one" />
        <Item value={swapped() ? 'a' : 'b'} id="two" />
        <Item value="c" />
      </Root>
    ))
    await settle()
    const ids = () => highlights().slice(0, 2)
    expect(ids()).toEqual(['one', 'two'])
    setSwapped(true)
    await settle()
    expect(ids()).toEqual(['two', 'one'])
    setSwapped(false)
    await settle()
    expect(ids()).toEqual(['one', 'two'])
  })

  test('a replacement keeps its ID when the option it replaced is cleaned up', async () => {
    const [first, setFirst] = createSignal(true)
    render(() => (
      <Root>
        <Switch>
          <Match when={first()}>
            <Item value="a" id="old" />
          </Match>
          <Match when={!first()}>
            <Item value="a" id="new" />
          </Match>
        </Switch>
        <Item value="b" />
        <Item value="c" />
      </Root>
    ))
    await settle()
    expect(highlights()[0]).toBe('old')
    setFirst(false)
    await settle()
    expect(highlights()[0]).toBe('new')
  })

  test('a reactive value in an unkeyed Show logs no strict reads', async () => {
    const [option] = createSignal<Option | undefined>(items[2])
    const count = await strictReads(() => (
      <Root>
        <Show when={option()}>{(o) => <Item value={o().value}>{o().label}</Item>}</Show>
      </Root>
    ))
    expect(count).toBe(0)
  })

  test('a static list logs no strict reads', async () => {
    const count = await strictReads(() => (
      <Root>
        <For each={items}>{(o) => <Item value={o.value}>{o.label}</Item>}</For>
      </Root>
    ))
    expect(count).toBe(0)
  })
})

test('For over the Combobox.Content callback list logs no strict reads', async () => {
  const count = await strictReads(() => (
    <Combobox items={items}>
      <Combobox.Input />
      <Combobox.Positioner>
        <Combobox.Content>
          {(list) => (
            <For each={list}>{(o) => <Combobox.Item value={o.value}>{o.label}</Combobox.Item>}</For>
          )}
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox>
  ))
  expect(count).toBe(0)
})
