import { cleanup, render, waitFor } from '@solidjs/testing-library'
import { createRoot, flush, For } from 'solid-js'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Listbox } from '../listbox'
import { Menu } from '../menu'
import { Select } from '../select'
import { createTypeaheadBuffer } from './typeahead-buffer'

const labels = ['Apple', 'Banana', 'Cherry', 'Cranberry']

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 100, 30),
  ] as unknown as DOMRectList)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function press(el: Element, key: string) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}
function advance(ms: number) {
  vi.advanceTimersByTime(ms)
  flush()
}

/** One mounted component that accepts typeahead keys. */
interface Subject {
  type(key: string): void
  /** Label of the last match. */
  match(): string | null | undefined
}

function mountMenu() {
  return render(() => (
    <Menu>
      <Menu.Trigger>Actions</Menu.Trigger>
      <Menu.Positioner>
        <Menu.Content>
          <For each={labels}>{(label) => <Menu.Item>{label}</Menu.Item>}</For>
        </Menu.Content>
      </Menu.Positioner>
    </Menu>
  ))
}
function mountSelect() {
  return render(() => (
    <Select items={labels.map((label) => ({ value: label, label }))}>
      <Select.Trigger aria-label="Fruit">
        <Select.Value placeholder="Pick" />
      </Select.Trigger>
      <Select.Positioner>
        <Select.Content>
          <For each={labels}>{(label) => <Select.Item value={label} />}</For>
        </Select.Content>
      </Select.Positioner>
    </Select>
  ))
}

const focused: Subject = {
  type: (key) => press(document.activeElement!, key),
  match: () => document.activeElement?.textContent,
}
const subjects: [string, () => Promise<Subject> | Subject][] = [
  [
    'Menu',
    async () => {
      const view = mountMenu()
      view.getByText('Actions').click()
      await waitFor(() => {
        flush()
        expect(view.getByText('Apple')).toHaveFocus()
      })
      return focused
    },
  ],
  [
    'Listbox',
    () => {
      const view = render(() => (
        <Listbox aria-label="Fruit">
          <For each={labels}>{(label) => <Listbox.Item value={label}>{label}</Listbox.Item>}</For>
        </Listbox>
      ))
      flush()
      view.getByText('Apple').focus()
      return focused
    },
  ],
  [
    'closed Select',
    () => {
      const trigger = mountSelect().getByRole('combobox')
      return { type: (key) => press(trigger, key), match: () => trigger.textContent }
    },
  ],
]

describe('createTypeaheadBuffer', () => {
  function setup() {
    vi.useFakeTimers()
    return createRoot((dispose) => ({ dispose, buffer: createTypeaheadBuffer() }))
  }

  test('clears 700ms after the last update', () => {
    const { buffer, dispose } = setup()
    buffer.update('c')
    flush()
    advance(600)
    buffer.update('cr')
    flush()
    advance(699)
    expect(buffer.search()).toBe('cr')
    advance(1)
    expect(buffer.search()).toBe('')
    dispose()
  })
  test('reset clears immediately and cannot shorten the next search', () => {
    const { buffer, dispose } = setup()
    buffer.update('c')
    flush()
    advance(600)
    buffer.reset()
    flush()
    expect(buffer.search()).toBe('')
    expect(vi.getTimerCount()).toBe(0)
    buffer.update('b')
    flush()
    advance(699)
    expect(buffer.search()).toBe('b')
    dispose()
  })
  test('disposing the owner cancels the timeout', () => {
    const { buffer, dispose } = setup()
    buffer.update('c')
    expect(vi.getTimerCount()).toBe(1)
    dispose()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe.each(subjects)('%s typeahead', (_name, mount) => {
  test('each key renews the deadline, then an idle 700ms starts a new search', async () => {
    const subject = await mount()
    vi.useFakeTimers()
    subject.type('c')
    expect(subject.match()).toBe('Cherry')
    advance(600)
    subject.type('r')
    expect(subject.match()).toBe('Cranberry')
    // Past the first deadline, "a" still extends "cr" instead of matching Apple.
    advance(600)
    subject.type('a')
    expect(subject.match()).toBe('Cranberry')
    advance(699)
    subject.type('n')
    expect(subject.match()).toBe('Cranberry')
    advance(700)
    subject.type('a')
    expect(subject.match()).toBe('Apple')
  })
  test('unmounting cancels the pending timeout', async () => {
    const subject = await mount()
    vi.useFakeTimers()
    const set = vi.spyOn(globalThis, 'setTimeout')
    const clear = vi.spyOn(globalThis, 'clearTimeout')
    subject.type('c')
    const pending = set.mock.calls.findIndex(([, delay]) => delay === 700)
    expect(pending).not.toBe(-1)
    const timer = set.mock.results[pending]!.value
    expect(clear).not.toHaveBeenCalledWith(timer)
    cleanup()
    flush()
    expect(clear).toHaveBeenCalledWith(timer)
  })
})

describe('closing a popup discards its search', () => {
  test('Menu', async () => {
    const view = mountMenu()
    const trigger = view.getByText('Actions')
    const open = async () => {
      trigger.click()
      await waitFor(() => {
        flush()
        expect(view.getByText('Apple')).toHaveFocus()
      })
    }
    await open()
    // Freeze the idle deadline so only closing can clear the search.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    press(view.getByText('Apple'), 'c')
    expect(view.getByText('Cherry')).toHaveFocus()
    vi.useRealTimers()
    trigger.click()
    flush()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await open()
    press(view.getByText('Apple'), 'b')
    expect(view.getByText('Banana')).toHaveFocus()
  })
  test('Select', () => {
    vi.useFakeTimers()
    const trigger = mountSelect().getByRole('combobox')
    press(trigger, 'ArrowDown')
    press(trigger, 'c')
    expect(trigger.getAttribute('aria-activedescendant')).toContain('Cherry')
    press(trigger, 'Escape')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    press(trigger, 'b')
    expect(trigger.textContent).toBe('Banana')
  })
})
