import { cleanup, render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { Combobox } from '../combobox'
import { Field } from '../field'
import { Select } from '../select'
import { Tooltip } from '../tooltip'

afterEach(() => {
  cleanup()
  flush()
})

const items = [
  { value: 'a', label: 'Apple' },
  { value: 'b', label: 'Pear' },
]

interface RootProps {
  blocked: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}
type RootOptions = Omit<RootProps, 'blocked'> & { disabled?: boolean; readonly?: boolean }

function SelectRoot(props: RootOptions) {
  return (
    <Select items={items} {...props}>
      <Select.Trigger aria-label="Fruit" />
      <Select.Positioner>
        <Select.Content data-popup>
          <Select.Item value="a" />
          <Select.Item value="b" />
        </Select.Content>
      </Select.Positioner>
    </Select>
  )
}
function ComboboxRoot(props: RootOptions) {
  return (
    <Combobox items={items} {...props}>
      <Combobox.Input aria-label="Fruit" />
      <Combobox.Positioner>
        <Combobox.Content data-popup />
      </Combobox.Positioner>
    </Combobox>
  )
}
function TooltipRoot(props: RootOptions) {
  return (
    <Tooltip {...props}>
      <Tooltip.Trigger>Save</Tooltip.Trigger>
      <Tooltip.Positioner>
        <Tooltip.Content data-popup>Hint</Tooltip.Content>
      </Tooltip.Positioner>
    </Tooltip>
  )
}

const cases: [string, (props: RootProps) => JSX.Element][] = [
  ['disabled Select', (props) => <SelectRoot {...props} disabled={props.blocked} />],
  ['readonly Select', (props) => <SelectRoot {...props} readonly={props.blocked} />],
  [
    'Select in a disabled Field',
    (props) => (
      <Field as="fieldset" disabled={props.blocked}>
        <SelectRoot {...props} />
      </Field>
    ),
  ],
  ['disabled Combobox', (props) => <ComboboxRoot {...props} disabled={props.blocked} />],
  ['readonly Combobox', (props) => <ComboboxRoot {...props} readonly={props.blocked} />],
  [
    'Combobox in a disabled Field',
    (props) => (
      <Field as="fieldset" disabled={props.blocked}>
        <ComboboxRoot {...props} />
      </Field>
    ),
  ],
  ['disabled Tooltip', (props) => <TooltipRoot {...props} disabled={props.blocked} />],
]
const shown = () => !!document.querySelector('[data-popup]')

describe.each(cases)('%s', (_name, Root) => {
  test('closes once and stays closed when the block clears', () => {
    const [blocked, setBlocked] = createSignal(false)
    const change = vi.fn()
    render(() => <Root blocked={blocked()} defaultOpen onOpenChange={change} />)
    flush()
    expect(shown()).toBe(true)
    setBlocked(true)
    flush()
    expect(shown()).toBe(false)
    expect(change).toHaveBeenCalledExactlyOnceWith(false)
    setBlocked(false)
    flush()
    expect(shown()).toBe(false)
    expect(change).toHaveBeenCalledOnce()
  })

  test('asks a controlled owner to close once', () => {
    const [blocked, setBlocked] = createSignal(false)
    const [open, setOpen] = createSignal(true)
    const change = vi.fn(setOpen)
    render(() => <Root blocked={blocked()} open={open()} onOpenChange={change} />)
    flush()
    setBlocked(true)
    flush()
    expect(change).toHaveBeenCalledExactlyOnceWith(false)
    setBlocked(false)
    flush()
    expect(shown()).toBe(false)
    expect(change).toHaveBeenCalledOnce()
  })

  test('stays quiet when the owner closes and blocks together, or mounts blocked', () => {
    const [blocked, setBlocked] = createSignal(false)
    const [open, setOpen] = createSignal(true)
    const change = vi.fn()
    render(() => (
      <>
        <Root blocked={blocked()} open={open()} onOpenChange={change} />
        <Root blocked open onOpenChange={change} />
      </>
    ))
    flush()
    setOpen(false)
    setBlocked(true)
    flush()
    expect(shown()).toBe(false)
    expect(change).not.toHaveBeenCalled()
  })
})
