import { Combobox, Select } from '@xenon-ui/solid'
import { render, type JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { Show, flush } from 'solid-js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

const items = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear' },
]
const kinds = ['Select', 'Combobox'] as const

function mount(children: () => JSX.Element) {
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(children, container)
  onTestFinished(() => {
    dispose()
    container.remove()
    flush()
  })
  flush()
  return within(container)
}

/** Render one control whose popup holds extra content beside the list. */
function Picker(props: {
  kind: (typeof kinds)[number]
  onMouseDown?: (event: MouseEvent) => void
  children?: JSX.Element
}) {
  return (
    <Show
      when={props.kind === 'Select'}
      fallback={
        <Combobox items={items}>
          <Combobox.Input aria-label="Fruit" />
          <Combobox.Positioner onMouseDown={props.onMouseDown}>
            {props.children}
            <Combobox.Content aria-label="Fruit" />
          </Combobox.Positioner>
        </Combobox>
      }
    >
      <Select items={items}>
        <Select.Trigger aria-label="Fruit">
          <Select.Value />
        </Select.Trigger>
        <Select.Positioner onMouseDown={props.onMouseDown}>
          {props.children}
          <Select.Content>
            <Select.Item value="apple" />
            <Select.Item value="pear" />
          </Select.Content>
        </Select.Positioner>
      </Select>
    </Show>
  )
}

async function open(view: ReturnType<typeof mount>) {
  const control = view.getByRole('combobox', { name: 'Fruit' })
  control.focus()
  await userEvent.keyboard('{ArrowDown}')
  const list = await view.findByRole('listbox')
  await vi.waitFor(() => expect(list).toBeVisible())
  return control
}

test.each(kinds)('%s popup keeps focus when non-interactive content is pressed', async (kind) => {
  const view = mount(() => (
    <Picker kind={kind}>
      <h2 tabindex="-1">Programmatic heading</h2>
      <p contenteditable="false">Fixed text</p>
    </Picker>
  ))
  const control = await open(view)
  for (const text of ['Programmatic heading', 'Fixed text']) {
    await userEvent.click(view.getByText(text))
    expect.soft(document.activeElement, text).toBe(control)
    control.focus()
  }
})

test.each(kinds)('%s popup lets focusable content take focus', async (kind) => {
  const view = mount(() => (
    <Picker kind={kind}>
      <div tabindex="0">Focusable</div>
      <p contenteditable="true">Editable</p>
      <p contenteditable="">Bare editable</p>
      <p contenteditable="plaintext-only">Plain editable</p>
    </Picker>
  ))
  const control = await open(view)
  for (const text of ['Focusable', 'Editable', 'Bare editable', 'Plain editable']) {
    control.focus()
    await userEvent.click(view.getByText(text, { exact: true }))
    expect.soft(document.activeElement, text).toBe(view.getByText(text, { exact: true }))
  }
})

test.each(kinds)('%s Positioner runs an author mousedown handler once', async (kind) => {
  const press = vi.fn((event: MouseEvent) => event.defaultPrevented)
  const view = mount(() => (
    <Picker kind={kind} onMouseDown={press}>
      <p>Heading</p>
    </Picker>
  ))
  const control = await open(view)
  await userEvent.click(view.getByText('Heading'))
  expect(press).toHaveBeenCalledTimes(1)
  expect(press).toHaveReturnedWith(false)
  expect(control).toHaveFocus()
})
