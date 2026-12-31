import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, flush, For, Show } from 'solid-js'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { Select } from './index'
import { Field } from '../field'
afterEach(cleanup)
const items = [
  { value: 'a', label: 'Apple' },
  { value: 'b', label: 'Banana', disabled: true },
  { value: 'c', label: 'Cherry' },
]
function press(el: HTMLElement, key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  el.dispatchEvent(event)
  flush()
  return event
}
function Parts() {
  return (
    <>
      <Select.Trigger aria-label="Fruit">
        <Select.Value placeholder="Pick" />
      </Select.Trigger>
      <Select.Positioner>
        <Select.Content>
          <Select.Item value="a" />
          <Select.Item value="b" />
          <Select.Item value="c" />
        </Select.Content>
      </Select.Positioner>
    </>
  )
}
describe('Select', () => {
  test('closed metadata display and typeahead work before mounting popup', () => {
    const change = vi.fn()
    const view = render(() => (
      <Select items={items} onValueChange={change}>
        <Parts />
      </Select>
    ))
    const trigger = view.getByRole('combobox')
    expect(trigger.textContent).toBe('Pick')
    expect(change).not.toHaveBeenCalled()
    press(trigger, 'c')
    expect(trigger.textContent).toBe('Cherry')
    expect(change).toHaveBeenCalledExactlyOnceWith('c')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
  test('navigation retains trigger focus and Escape cancels the pending value', () => {
    const change = vi.fn()
    const view = render(() => (
      <Select items={items} defaultValue="a" onValueChange={change}>
        <Parts />
      </Select>
    ))
    const trigger = view.getByRole('combobox')
    trigger.focus()
    press(trigger, 'ArrowDown')
    press(trigger, 'ArrowDown')
    expect(trigger).toHaveFocus()
    expect(trigger.getAttribute('aria-activedescendant')).toContain('option-c')
    press(trigger, 'Escape')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger.textContent).toBe('Apple')
    expect(change).not.toHaveBeenCalled()
    press(trigger, 'ArrowDown')
    press(trigger, 'ArrowDown')
    press(trigger, 'Enter')
    expect(trigger.textContent).toBe('Cherry')
    expect(change).toHaveBeenCalledExactlyOnceWith('c')
  })
  test('Tab closes without preventing default and author handlers can cancel opening', () => {
    const view = render(() => (
      <Select items={items}>
        <Select.Trigger
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault()
          }}
        >
          Fruit
        </Select.Trigger>
        <Select.Positioner>
          <Select.Content>
            <Select.Item value="a" />
          </Select.Content>
        </Select.Positioner>
      </Select>
    ))
    const trigger = view.getByRole('combobox')
    press(trigger, 'Enter')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    press(trigger, 'ArrowDown')
    expect(press(trigger, 'Tab').defaultPrevented).toBe(false)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
  test('native form value, reset, required focus forwarding, and Field descriptions', async () => {
    const change = vi.fn()
    const view = render(() => (
      <form>
        <Field required name="fruit">
          <Field.Label>Fruit</Field.Label>
          <Select items={items} onValueChange={change}>
            <Parts />
          </Select>
          <Field.Description>Choose fruit</Field.Description>
        </Field>
      </form>
    ))
    const trigger = view.getByRole('combobox')
    const form = view.container.querySelector('form')!
    expect(trigger).toHaveAttribute('aria-required', 'true')
    expect(trigger).toHaveAttribute('aria-describedby', view.getByText('Choose fruit').id)
    expect(form.checkValidity()).toBe(false)
    expect(trigger).toHaveFocus()
    press(trigger, 'c')
    expect(new FormData(form).get('fruit')).toBe('c')
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    flush()
    expect(trigger.textContent).toBe('Pick')
    expect(change).toHaveBeenCalledTimes(1)
  })
  test('controlled requests wait for props and readonly ignores interaction', () => {
    const change = vi.fn()
    let setValue!: (value: string) => void
    const view = render(() => {
      const [value, set] = createSignal('a')
      setValue = set
      return (
        <Select items={items} value={value()} onValueChange={change}>
          <Parts />
        </Select>
      )
    })
    const trigger = view.getByRole('combobox')
    press(trigger, 'c')
    expect(change).toHaveBeenCalledWith('c')
    expect(trigger.textContent).toBe('Apple')
    setValue('c')
    flush()
    expect(trigger.textContent).toBe('Cherry')
  })
  test('custom popup and option IDs resolve while open, and pointer selection respects disabled metadata', () => {
    const change = vi.fn()
    const view = render(() => (
      <Select items={items} onValueChange={change}>
        <Select.Trigger>Fruit</Select.Trigger>
        <Select.Positioner>
          <Select.Content id="fruits">
            <Select.Item id="apple-option" value="a">
              Apple option
            </Select.Item>
            <Select.Item value="b">Banana option</Select.Item>
            <Select.Item value="c">Cherry option</Select.Item>
          </Select.Content>
        </Select.Positioner>
      </Select>
    ))
    const trigger = view.getByRole('combobox')
    press(trigger, 'ArrowDown')
    expect(trigger).toHaveAttribute('aria-controls', 'fruits')
    expect(trigger).toHaveAttribute('aria-activedescendant', 'apple-option')
    view.getByText('Banana option').click()
    flush()
    expect(change).not.toHaveBeenCalled()
    view.getByText('Cherry option').click()
    flush()
    expect(change).toHaveBeenCalledExactlyOnceWith('c')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
  test('readonly and disabled controls cannot open or typeahead, and disabled forms omit their value', () => {
    const view = render(() => (
      <form>
        <Select items={items} readonly name="readonly" defaultValue="a">
          <Select.Trigger>Readonly fruit</Select.Trigger>
        </Select>
        <Select items={items} disabled name="disabled" defaultValue="a">
          <Select.Trigger>Disabled fruit</Select.Trigger>
        </Select>
      </form>
    ))
    const controls = view.getAllByRole('combobox')
    for (const control of controls) {
      press(control, 'ArrowDown')
      press(control, 'c')
      expect(control).toHaveAttribute('aria-expanded', 'false')
    }
    const data = new FormData(view.container.querySelector('form')!)
    expect(data.get('readonly')).toBe('a')
    expect(data.has('disabled')).toBe(false)
  })
  test('native controlled autofill and reset restore the committed value', async () => {
    const change = vi.fn()
    const view = render(() => (
      <form>
        <Select items={items} value="a" name="fruit" onValueChange={change}>
          <Parts />
        </Select>
      </form>
    ))
    const form = view.container.querySelector('form')!
    const native = form.querySelector('select')!
    native.value = 'c'
    native.dispatchEvent(new Event('change', { bubbles: true }))
    flush()
    expect(change).toHaveBeenCalledWith('c')
    expect(native.value).toBe('a')
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    flush()
    expect(native.value).toBe('a')
  })
  test('author option handlers can cancel pointer selection', () => {
    const change = vi.fn()
    const view = render(() => (
      <Select items={items} onValueChange={change}>
        <Select.Trigger>Fruit</Select.Trigger>
        <Select.Positioner>
          <Select.Content>
            <Select.Item value="a" onClick={(event) => event.preventDefault()}>
              Cancel Apple
            </Select.Item>
          </Select.Content>
        </Select.Positioner>
      </Select>
    ))
    const trigger = view.getByRole('combobox')
    press(trigger, 'ArrowDown')
    view.getByText('Cancel Apple').click()
    flush()
    expect(change).not.toHaveBeenCalled()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
  })
})

test('Select Portal and Viewport preserve listbox semantics and native form ownership', async () => {
  const mount = document.createElement('div')
  document.body.append(mount)
  let viewport: HTMLDivElement | undefined
  const scrolled = vi.fn()
  const change = vi.fn()
  const view = render(() => (
    <form>
      <Select items={items} name="fruit" required onValueChange={change}>
        <Select.Trigger aria-label="Portaled fruit">
          <Select.Value placeholder="Choose" />
        </Select.Trigger>
        <Select.Portal container={mount}>
          <Select.Positioner>
            <Select.Content>
              <Select.Viewport
                ref={(el) => {
                  viewport = el
                }}
                role="presentation"
                onScroll={scrolled}
              >
                <Select.Item value="a" />
                <Select.Item value="c" />
              </Select.Viewport>
            </Select.Content>
          </Select.Positioner>
        </Select.Portal>
      </Select>
    </form>
  ))
  try {
    const form = view.container.querySelector('form')!
    const native = form.querySelector('select')!
    expect(native.form).toBe(form)
    expect(form.checkValidity()).toBe(false)
    const trigger = view.getByRole('combobox')
    trigger.click()
    flush()
    const listbox = mount.querySelector('[role="listbox"]')!
    expect(listbox).not.toBeNull()
    expect(viewport?.parentElement).toBe(listbox)
    expect(viewport).toHaveAttribute('data-state', 'open')
    expect(viewport).toHaveAttribute('role', 'presentation')
    expect(viewport).not.toHaveAttribute('tabindex')
    viewport!.dispatchEvent(new Event('scroll'))
    expect(scrolled).toHaveBeenCalledOnce()
    expect(mount.querySelector('select')).toBeNull()
    ;(mount.querySelector('[role="option"]') as HTMLElement).click()
    flush()
    expect(new FormData(form).get('fruit')).toBe('a')
    expect(form.checkValidity()).toBe(true)
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    flush()
    expect(new FormData(form).get('fruit')).toBe('')
    expect(form.checkValidity()).toBe(false)
    expect(change).toHaveBeenCalledTimes(1)
  } finally {
    view.unmount()
    mount.remove()
  }
})

test('default labels for mounted options read metadata a linear number of times', () => {
  function mount(size: number) {
    let reads = 0
    const values = Array.from({ length: size }, (_, i) => String(i))
    const options = values.map((value) => ({
      get value() {
        reads++
        return value
      },
      label: 'Item ' + value,
      disabled: value === '0',
    }))
    const view = render(() => (
      <Select items={options} defaultOpen>
        <Select.Trigger aria-label="Item" />
        <Select.Positioner>
          <Select.Content>
            <For each={values}>{(value) => <Select.Item value={value} />}</For>
          </Select.Content>
        </Select.Positioner>
      </Select>
    ))
    flush()
    const rows = view.container.querySelectorAll('[role="option"]')
    expect(rows).toHaveLength(size)
    expect(rows[0]?.textContent).toBe('Item 0')
    expect(rows[size - 1]?.textContent).toBe('Item ' + (size - 1))
    view.unmount()
    return reads
  }
  expect(mount(160)).toBeLessThan(5 * mount(40))
})

test('default labels follow replaced metadata while custom children win', () => {
  const [options, replace] = createSignal(items)
  const view = render(() => (
    <Select items={options()} defaultOpen>
      <Select.Trigger aria-label="Fruit" />
      <Select.Positioner>
        <Select.Content>
          <Select.Item value="a">Custom</Select.Item>
          <Select.Item value="b" />
        </Select.Content>
      </Select.Positioner>
    </Select>
  ))
  const labels = () =>
    Array.from(view.container.querySelectorAll('[role="option"]'), (row) => row.textContent)
  expect(labels()).toEqual(['Custom', 'Banana'])
  replace(items.map((item) => ({ ...item, label: item.label.toUpperCase() })))
  flush()
  expect(labels()).toEqual(['Custom', 'BANANA'])
})

test('duplicate options keep the remaining author ID when the latest one leaves', () => {
  const [extra, setExtra] = createSignal(false)
  const [id, setId] = createSignal('first')
  const view = render(() => (
    <Select items={items} defaultOpen>
      <Select.Trigger aria-label="Fruit" />
      <Select.Positioner>
        <Select.Content>
          <Select.Item value="a" id={id()} />
          <Show when={extra()}>
            <Select.Item value="a" id="second" />
          </Show>
        </Select.Content>
      </Select.Positioner>
    </Select>
  ))
  flush()
  const trigger = view.getByRole('combobox')
  trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
  flush()
  const active = () => trigger.getAttribute('aria-activedescendant')
  expect(active()).toBe('first')
  setExtra(true)
  flush()
  expect(active()).toBe('second')
  // The earlier option updates in place without taking the value back.
  setId('renamed')
  flush()
  expect(active()).toBe('second')
  setExtra(false)
  flush()
  expect(active()).toBe('renamed')
})

test('option ID updates reach the active descendant without rebuilding the Core snapshot', () => {
  const [id, setId] = createSignal<string | undefined>('before')
  let reads = 0
  const options = items.map((item) => ({
    ...item,
    get value() {
      reads++
      return item.value
    },
  }))
  const view = render(() => (
    <Select items={options} defaultOpen>
      <Select.Trigger aria-label="Fruit" />
      <Select.Positioner>
        <Select.Content>
          <Select.Item value="a" id={id()} />
        </Select.Content>
      </Select.Positioner>
    </Select>
  ))
  flush()
  const trigger = view.getByRole('combobox')
  trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
  flush()
  reads = 0
  setId('after')
  flush()
  expect(trigger).toHaveAttribute('aria-activedescendant', 'after')
  setId(undefined)
  flush()
  expect(trigger).toHaveAttribute(
    'aria-activedescendant',
    view.container.querySelector('[role=option]')!.id
  )
  expect(reads).toBe(0)
})

test('the active descendant clears while no option renders the active value', () => {
  const [shown, setShown] = createSignal(true)
  const [value, setValue] = createSignal('a')
  const [id, setId] = createSignal<string>()
  const view = render(() => (
    <Select items={items} defaultOpen>
      <Select.Trigger aria-label="Fruit" />
      <Select.Positioner>
        <Select.Content>
          <Show when={shown()}>
            <Select.Item value={value()} id={id()} />
          </Show>
        </Select.Content>
      </Select.Positioner>
    </Select>
  ))
  flush()
  const control = view.getByRole('combobox')
  const active = () => control.getAttribute('aria-activedescendant')
  const row = () => view.container.querySelector('[role=option]')!
  press(control, 'Home')
  const generated = row().id
  expect(generated).not.toBe('')
  expect(active()).toBe(generated)

  setShown(false)
  flush()
  expect(active()).toBeNull()
  setShown(true)
  flush()
  expect(active()).toBe(generated)
  expect(row().id).toBe(generated)

  setValue('c')
  flush()
  expect(active()).toBeNull()
  setValue('a')
  flush()
  expect(active()).toBe(generated)

  // The same holds for an author ID, including one that changes while the row is gone.
  setId('before')
  flush()
  expect(active()).toBe('before')
  setShown(false)
  flush()
  expect(active()).toBeNull()
  setId('after')
  setShown(true)
  flush()
  expect(active()).toBe('after')
})
