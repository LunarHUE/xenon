// Roots keep registered items in memos that rerun before a removed child is cleaned up.
// An item must therefore publish its props instead of letting the root read them (#99, #102).
import { cleanup, render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { createSignal, flush, Match, resetErrorHalt, Show, Switch, type Accessor } from 'solid-js'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Accordion } from '../accordion'
import { Combobox } from '../combobox'
import { Command } from '../command'
import { Field } from '../field'
import { Listbox } from '../listbox'
import { RadioGroup } from '../radio-group'
import { Resizable } from '../resizable'
import { Select } from '../select'
import { Tabs } from '../tabs'
import { ToggleGroup } from '../toggle-group'
import { Toolbar } from '../toolbar'

type Data = { id: string }
type Item = (data: Accessor<Data>) => JSX.Element
interface Family {
  /** Renders the root around the item under test, between two static siblings where order matters. */
  ui: (slot: (item: Item) => JSX.Element) => JSX.Element
  /** Brings the mounted fixture into the state that reads the registration. */
  open?: () => void
  /** Proves the root uses the item's current props. */
  check: (id: string) => void
}

const change = vi.fn()
const errors: string[] = []
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  change.mockClear()
  errors.length = 0
  // Solid logs and reports an uncaught error besides throwing it. The tests assert on it.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(globalThis, 'reportError').mockImplementation((error) => {
    errors.push(String(error))
  })
})
afterEach(() => {
  cleanup()
  revive()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/**
 * Clears a halt, which is global to the Solid copy and would fail every later test in this
 * file. Reviving reruns work the halt interrupted, and that can throw and halt again.
 */
const revive = () => {
  for (let tries = 0; tries < 20; tries++) {
    resetErrorHalt()
    try {
      flush()
      return
    } catch {
      // Retry with the failed computation out of the queue.
    }
  }
  throw new Error('Solid stayed halted, so later results in this file are unreliable')
}
const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
}
/** Settles, recording an escaped error so the assertions after it still run. */
const attempt = async (run: () => void) => {
  try {
    run()
    await settle()
  } catch (error) {
    errors.push(String(error))
  }
}
const find = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const get = (id: string) => {
  const el = find(id)
  if (!el) throw new Error(`Missing ${id}`)
  return el
}
const press = (el: Element, key: string) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}
const reference = (el: Element, name = 'aria-activedescendant') =>
  document.getElementById(el.getAttribute(name) ?? '')
/** Moves from the first sibling, expecting the item, or the last sibling when it is skipped. */
const moves = (key: string, target = 'item') => {
  get('first').focus()
  flush()
  press(get('first'), key)
  expect(document.activeElement).toBe(get(target))
}
const off = (id: string) => id === 'delta'
const skips = (key: string) => (id: string) => moves(key, off(id) ? 'last' : 'item')
const search = (query: string) => {
  const input = get('control') as HTMLInputElement
  input.value = query
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  flush()
  return reference(input)
}

const command =
  (item: Item): Family['ui'] =>
  (slot) => (
    <Command>
      <Command.Input data-testid="control" />
      <Command.List>
        <Command.Item value="first">First</Command.Item>
        {slot(item)}
        <Command.Item value="last">Last</Command.Item>
      </Command.List>
    </Command>
  )
const listbox =
  (item: Item): Family['ui'] =>
  (slot) => (
    <Listbox>
      <Listbox.Item value="first" data-testid="first">
        First
      </Listbox.Item>
      {slot(item)}
      <Listbox.Item value="last" data-testid="last">
        Last
      </Listbox.Item>
    </Listbox>
  )
const radio =
  (item: Item): Family['ui'] =>
  (slot) => (
    <RadioGroup onValueChange={change}>
      <RadioGroup.Item as="button" value="first" data-testid="first" />
      {slot(item)}
      <RadioGroup.Item as="button" value="last" data-testid="last" />
    </RadioGroup>
  )
const tabs =
  (item: Item): Family['ui'] =>
  (slot) => (
    <Tabs defaultValue="first" onValueChange={change}>
      <Tabs.List>
        <Tabs.Tab value="first" data-testid="first" />
        {slot(item)}
        <Tabs.Tab value="last" data-testid="last" />
      </Tabs.List>
    </Tabs>
  )
const toggles =
  (item: Item): Family['ui'] =>
  (slot) => (
    <ToggleGroup onValueChange={change}>
      <ToggleGroup.Item value="first" data-testid="first" />
      {slot(item)}
      <ToggleGroup.Item value="last" data-testid="last" />
    </ToggleGroup>
  )
const options = [
  { value: 'dynamic', label: 'Dynamic' },
  { value: 'last', label: 'Last' },
]
/** Highlights the first option, which is the one under test. */
const highlight = () => {
  press(get('control'), 'ArrowDown')
  if (!reference(get('control'))) press(get('control'), 'ArrowDown')
}
const highlighted = (id: string) => {
  expect(get('control')).toHaveAttribute('aria-activedescendant', `row-${id}`)
  expect(reference(get('control'))).toBe(get('item'))
}
const described = (id: string) => {
  expect(get('control')).toHaveAttribute('aria-describedby', `note-${id}`)
  expect(reference(get('control'), 'aria-describedby')).toBe(get('item'))
}

const families: Record<string, Family> = {
  'Command.Item value': {
    ui: command((data) => (
      <Command.Item value={data().id} data-testid="item">
        Item
      </Command.Item>
    )),
    check: (id) => expect(search(id)).toBe(get('item')),
  },
  'Command.Item keywords': {
    ui: command((data) => (
      <Command.Item value="dynamic" keywords={[data().id]} data-testid="item">
        Item
      </Command.Item>
    )),
    check: (id) => expect(search(id)).toBe(get('item')),
  },
  'Command.Item disabled': {
    ui: command((data) => (
      <Command.Item value="dynamic" disabled={off(data().id)} data-testid="item">
        Item
      </Command.Item>
    )),
    check: (id) => expect(search('dynamic')).toBe(off(id) ? null : get('item')),
  },
  'Listbox.Item value': {
    ui: listbox((data) => (
      <Listbox.Item value={data().id} data-testid="item">
        Item
      </Listbox.Item>
    )),
    check: () => moves('ArrowDown'),
  },
  'Listbox.Item textValue': {
    ui: listbox((data) => (
      <Listbox.Item value="dynamic" textValue={data().id} data-testid="item" />
    )),
    check: (id) => {
      moves(id[0]!)
      vi.advanceTimersByTime(5000)
    },
  },
  'Listbox.Item disabled': {
    ui: listbox((data) => (
      <Listbox.Item value="dynamic" disabled={off(data().id)} data-testid="item" />
    )),
    check: skips('ArrowDown'),
  },
  'Combobox.Item id': {
    ui: (slot) => (
      <Combobox items={options}>
        <Combobox.Input data-testid="control" />
        <Combobox.Positioner>
          <Combobox.Content>
            {slot((data) => (
              <Combobox.Item value="dynamic" id={`row-${data().id}`} data-testid="item" />
            ))}
            <Combobox.Item value="last" />
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    ),
    open: highlight,
    check: highlighted,
  },
  'Select.Item id': {
    ui: (slot) => (
      <Select items={options}>
        <Select.Trigger data-testid="control" />
        <Select.Positioner>
          <Select.Content>
            {slot((data) => (
              <Select.Item value="dynamic" id={`row-${data().id}`} data-testid="item" />
            ))}
            <Select.Item value="last" />
          </Select.Content>
        </Select.Positioner>
      </Select>
    ),
    open: highlight,
    check: highlighted,
  },
  'Field.Description id': {
    ui: (slot) => (
      <Field>
        <Field.Control data-testid="control" />
        {slot((data) => (
          <Field.Description id={`note-${data().id}`} data-testid="item" />
        ))}
      </Field>
    ),
    check: described,
  },
  'Field.Error id': {
    ui: (slot) => (
      <Field invalid>
        <Field.Control data-testid="control" />
        {slot((data) => (
          <Field.Error id={`note-${data().id}`} data-testid="item" />
        ))}
      </Field>
    ),
    check: described,
  },
  'RadioGroup.Item value': {
    ui: radio((data) => <RadioGroup.Item as="button" value={data().id} data-testid="item" />),
    check: (id) => {
      moves('ArrowDown')
      expect(change).toHaveBeenLastCalledWith(id)
    },
  },
  'RadioGroup.Item disabled': {
    ui: radio((data) => (
      <RadioGroup.Item as="button" value="dynamic" disabled={off(data().id)} data-testid="item" />
    )),
    check: skips('ArrowDown'),
  },
  'Tabs.Tab value': {
    ui: tabs((data) => <Tabs.Tab value={data().id} data-testid="item" />),
    check: (id) => {
      moves('ArrowRight')
      expect(change).toHaveBeenLastCalledWith(id)
    },
  },
  'Tabs.Tab disabled': {
    ui: tabs((data) => <Tabs.Tab value="dynamic" disabled={off(data().id)} data-testid="item" />),
    check: skips('ArrowRight'),
  },
  'ToggleGroup.Item value': {
    ui: toggles((data) => <ToggleGroup.Item value={data().id} data-testid="item" />),
    check: (id) => {
      moves('ArrowRight')
      get('item').click()
      flush()
      expect(change).toHaveBeenLastCalledWith(id)
      get('item').click()
      flush()
    },
  },
  'ToggleGroup.Item disabled': {
    ui: toggles((data) => (
      <ToggleGroup.Item value="dynamic" disabled={off(data().id)} data-testid="item" />
    )),
    // Disabled toggles stay reachable by arrow keys.
    check: (id) => {
      moves('ArrowRight')
      expect(get('item').hasAttribute('data-disabled')).toBe(off(id))
    },
  },
  'Toolbar.Button disabled': {
    ui: (slot) => (
      <Toolbar>
        <Toolbar.Button data-testid="first" />
        {slot((data) => (
          <Toolbar.Button
            disabled={off(data().id)}
            focusableWhenDisabled={false}
            data-testid="item"
          />
        ))}
        <Toolbar.Button data-testid="last" />
      </Toolbar>
    ),
    check: skips('ArrowRight'),
  },
  'Accordion.Item disabled': {
    ui: (slot) => (
      <Accordion>
        <Accordion.Item value="first">
          <Accordion.Trigger data-testid="first" />
        </Accordion.Item>
        {slot((data) => (
          <Accordion.Item value="dynamic" disabled={off(data().id)}>
            <Accordion.Trigger data-testid="item" />
          </Accordion.Item>
        ))}
        <Accordion.Item value="last">
          <Accordion.Trigger data-testid="last" />
        </Accordion.Item>
      </Accordion>
    ),
    check: skips('ArrowDown'),
  },
  'Resizable.Panel minSize': {
    ui: (slot) => (
      <Resizable panelCount={2}>
        {slot((data) => (
          <Resizable.Panel index={0} minSize={off(data().id) ? 30 : 20} data-testid="item" />
        ))}
        <Resizable.Handle index={0} data-testid="control" />
        <Resizable.Panel index={1} />
      </Resizable>
    ),
    check: (id) => expect(get('control')).toHaveAttribute('aria-valuemin', off(id) ? '30' : '20'),
  },
}

const guards: Record<string, (data: Accessor<Data | undefined>, item: Item) => JSX.Element> = {
  'Show with direct props': (data, item) => <Show when={data()}>{item(() => data()!)}</Show>,
  'Show with a callback accessor': (data, item) => (
    <Show when={data()}>{(current) => item(current)}</Show>
  ),
  'Match with a callback accessor': (data, item) => (
    <Switch>
      <Match when={data()}>{(current) => item(current)}</Match>
    </Switch>
  ),
  'keyed Show': (data, item) => (
    <Show when={data()} keyed>
      {(current) => item(() => current)}
    </Show>
  ),
}

async function mount(family: Family, guard: string) {
  const [data, setData] = createSignal<Data | undefined>({ id: 'beta' })
  const [count, setCount] = createSignal(0)
  const view = render(() => (
    <>
      <output data-testid="count">{count()}</output>
      {family.ui((item) => guards[guard]!(data, item))}
    </>
  ))
  await settle()
  family.open?.()
  await settle()
  family.check('beta')
  return { view, setData, bump: () => setCount((n) => n + 1) }
}

describe.each(Object.keys(guards))('removal by %s', (guard) => {
  test.each(Object.keys(families))('%s', async (name) => {
    const family = families[name]!
    const { view, setData, bump } = await mount(family, guard)
    const remove = async (count: string) => {
      await attempt(() => setData(undefined))
      await attempt(bump)
      expect({ errors, mounted: !!find('item'), count: get('count').textContent }).toEqual({
        errors: [],
        mounted: false,
        count,
      })
    }
    await remove('1')
    // The item remounts with other props, then leaves again.
    await attempt(() => setData({ id: 'delta' }))
    family.check('delta')
    await remove('2')
    await attempt(() => setData({ id: 'beta' }))
    family.check('beta')
    await attempt(() => view.unmount())
    expect(errors).toEqual([])
  })
})

test.each(Object.keys(families))('%s stays current without remounting', async (name) => {
  const family = families[name]!
  const { setData } = await mount(family, 'Show with a callback accessor')
  const host = get('item')
  for (const id of ['delta', 'beta']) {
    await attempt(() => setData({ id }))
    expect(errors).toEqual([])
    expect(get('item')).toBe(host)
    family.check(id)
  }
})
