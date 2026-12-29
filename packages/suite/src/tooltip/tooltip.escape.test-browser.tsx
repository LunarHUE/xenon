/**
 * Select, Combobox and Command handle Escape on the element that holds focus,
 * before the event reaches the layer stack. A visible Tooltip must still close first.
 */
import { Combobox } from '@xenon-ui/solid/combobox'
import { Command, useCommand } from '@xenon-ui/solid/command'
import { Select } from '@xenon-ui/solid/select'
import { Tooltip } from '@xenon-ui/solid/tooltip'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { flush, Show } from 'solid-js'
import { expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

const items = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
]
/** Whether the element is mounted and on screen. */
const shown = (id: string) => {
  flush()
  return !!document.getElementById(id)?.checkVisibility({ visibilityProperty: true })
}

/** The hovered element, with a tooltip. */
function Hint(props: { closeOnEscape?: boolean; style?: JSX.CSSProperties }) {
  return (
    <Tooltip openDelay={0} closeOnEscape={props.closeOnEscape}>
      <Tooltip.Trigger as="span" id="target" style={props.style}>
        Target
      </Tooltip.Trigger>
      <Tooltip.Positioner side="right">
        <Tooltip.Content id="tip">Hint</Tooltip.Content>
      </Tooltip.Positioner>
    </Tooltip>
  )
}
/** An item that exists only while its page is on top of the stack. */
function ThemesPage(props: { children: JSX.Element }) {
  const command = useCommand()
  return (
    <Show when={command.page() === 'themes'}>
      <Command.Item id="content" value="a">
        {props.children}
      </Command.Item>
    </Show>
  )
}
const outside: JSX.CSSProperties = { position: 'fixed', left: '300px', top: '10px' }

const popups: Record<string, (label: () => JSX.Element) => JSX.Element> = {
  Select: (label) => (
    <Select items={items} defaultOpen>
      <Select.Trigger id="control" aria-label="Pick">
        <Select.Value placeholder="Open" />
      </Select.Trigger>
      <Select.Positioner>
        <Select.Content id="content">
          <Select.Item value="a">{label()}</Select.Item>
          <Select.Item value="b">Beta</Select.Item>
        </Select.Content>
      </Select.Positioner>
    </Select>
  ),
  Combobox: (label) => (
    <Combobox items={items} defaultOpen>
      <Combobox.Input id="control" aria-label="Pick" />
      <Combobox.Positioner>
        <Combobox.Content id="content">
          <Combobox.Item value="a">{label()}</Combobox.Item>
          <Combobox.Item value="b">Beta</Combobox.Item>
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox>
  ),
  'Command page': (label) => (
    <Command.Dialog defaultOpen defaultPages={['themes']}>
      <Command.Input id="control" aria-label="Search" />
      <Command.List>
        <ThemesPage>{label()}</ThemesPage>
      </Command.List>
    </Command.Dialog>
  ),
}

/** Render with the pointer parked, focus the control, then hover the tooltip open. */
async function open(children: () => JSX.Element) {
  const rest = document.createElement('div')
  Object.assign(rest.style, { position: 'fixed', inset: '300px auto auto 300px', padding: '30px' })
  document.body.append(rest)
  await userEvent.hover(rest)
  rest.remove()
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(children, container)
  onTestFinished(() => {
    dispose()
    container.remove()
    flush()
  })
  await expect.poll(() => shown('content')).toBe(true)
  document.getElementById('control')!.focus()
  // The tooltip must open second, so its layer sits above the popup's.
  expect(shown('tip')).toBe(false)
  await userEvent.hover(document.getElementById('target')!)
  await expect.poll(() => shown('tip')).toBe(true)
  expect(shown('content')).toBe(true)
  expect(document.activeElement?.id).toBe('control')
}

for (const [name, popup] of Object.entries(popups)) {
  test(`Escape closes a tooltip inside an open ${name} first tooltip.dismissal.3`, async () => {
    await open(() => popup(() => <Hint />))
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => shown('tip')).toBe(false)
    expect(shown('content')).toBe(true)
    expect(document.activeElement?.id).toBe('control')

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => shown('content')).toBe(false)
    // Only the page pops; the palette needs a third Escape.
    if (name === 'Command page') expect(document.querySelector('dialog')!.open).toBe(true)
  })

  test(`Escape still reaches an open ${name} under a tooltip that ignores it tooltip.keyboard.3`, async () => {
    await open(() => popup(() => <Hint closeOnEscape={false} />))
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => shown('content')).toBe(false)
  })
}

for (const name of ['Select', 'Combobox']) {
  test(`Escape closes a tooltip outside an open ${name} first tooltip.dismissal.3 tooltip.keyboard.2`, async () => {
    await open(() => (
      <>
        {popups[name]!(() => 'Alpha')}
        <Hint style={outside} />
      </>
    ))
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => shown('tip')).toBe(false)
    expect(shown('content')).toBe(true)
    expect(document.activeElement?.id).toBe('control')

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => shown('content')).toBe(false)
  })
}
