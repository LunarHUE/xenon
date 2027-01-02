/**
 * Blocking an open popup closes it for good. Each popup opens with native input,
 * because the pointer or focus that opened it is still there when the block clears.
 */
import { Combobox } from '@xenon-ui/solid/combobox'
import { Field } from '@xenon-ui/solid/field'
import { Select } from '@xenon-ui/solid/select'
import { Tooltip } from '@xenon-ui/solid/tooltip'
import { render, type JSX } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

const items = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
]
interface Props {
  disabled?: boolean
  readonly?: boolean
  onOpenChange: (open: boolean) => void
}
const get = (id: string) => document.getElementById(id)!
const shown = () => {
  flush()
  return !!document.getElementById('content')?.checkVisibility({ visibilityProperty: true })
}
async function settle() {
  for (let frame = 0; frame < 3; frame++) {
    flush()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  }
  flush()
}

function SelectExample(props: Props) {
  return (
    <Select items={items} {...props}>
      <Select.Trigger id="open" aria-label="Pick">
        <Select.Value placeholder="Open" />
      </Select.Trigger>
      <Select.Positioner>
        <Select.Content id="content">
          <Select.Item value="a" />
          <Select.Item value="b" />
        </Select.Content>
      </Select.Positioner>
    </Select>
  )
}
function ComboboxExample(props: Props) {
  return (
    <Combobox items={items} {...props}>
      <Combobox.Input id="open" aria-label="Pick" />
      <Combobox.Positioner>
        <Combobox.Content id="content" aria-label="Options" />
      </Combobox.Positioner>
    </Combobox>
  )
}
function TooltipExample(props: Props) {
  return (
    <Tooltip openDelay={0} disabled={props.disabled} onOpenChange={props.onOpenChange}>
      <Tooltip.Trigger id="open">Save</Tooltip.Trigger>
      <Tooltip.Positioner side="right">
        <Tooltip.Content id="content">Hint</Tooltip.Content>
      </Tooltip.Positioner>
    </Tooltip>
  )
}

type Example = (props: Props) => JSX.Element
const click = () => userEvent.click(get('open'))
const type = async () => {
  await click()
  await userEvent.keyboard('{ArrowDown}')
}
const hover = () => userEvent.hover(get('open'))

for (const [title, Root, block, open] of [
  ['a disabled Select', SelectExample, 'disabled', click],
  ['a readonly Select', SelectExample, 'readonly', click],
  ['a Select in a disabled Field', SelectExample, 'field', click],
  ['a disabled Combobox', ComboboxExample, 'disabled', type],
  ['a readonly Combobox', ComboboxExample, 'readonly', type],
  ['a Combobox in a disabled Field', ComboboxExample, 'field', type],
  ['a disabled Tooltip tooltip.state.13', TooltipExample, 'disabled', hover],
] as [string, Example, 'disabled' | 'readonly' | 'field', () => Promise<void>][]) {
  test(`${title} closes once, stays closed when re-enabled and can open again`, async () => {
    const container = document.createElement('div')
    // Clear of the corner where the pointer rests between tests.
    container.style.padding = '60px'
    document.body.append(container)
    const [blocked, setBlocked] = createSignal(false)
    const change = vi.fn()
    const dispose = render(
      () => (
        <>
          <Field as="fieldset" disabled={block === 'field' && blocked()}>
            <Root
              disabled={block === 'disabled' && blocked()}
              readonly={block === 'readonly' && blocked()}
              onOpenChange={change}
            />
          </Field>
          <button id="outside">Outside</button>
        </>
      ),
      container
    )
    onTestFinished(() => {
      dispose()
      container.remove()
      flush()
    })
    flush()

    await open()
    await expect.poll(shown).toBe(true)
    expect(change).toHaveBeenCalledExactlyOnceWith(true)
    change.mockClear()

    setBlocked(true)
    await expect.poll(shown).toBe(false)
    expect(change).toHaveBeenCalledExactlyOnceWith(false)

    setBlocked(false)
    await settle()
    expect(shown()).toBe(false)
    if (Root !== TooltipExample) expect(get('open')).toHaveAttribute('aria-expanded', 'false')
    expect(change).toHaveBeenCalledOnce()

    await userEvent.click(get('outside'))
    await settle()
    expect(shown()).toBe(false)
    change.mockClear()

    await open()
    await expect.poll(shown).toBe(true)
    expect(change).toHaveBeenCalledExactlyOnceWith(true)
  })
}
