/**
 * Closing or removing an open overlay returns focus while Solid tears it down.
 * App focus handlers and blur-committed drafts run inside that native focus move
 * and must be able to write ordinary signals.
 */
import {
  Combobox,
  ContextMenu,
  Menubar,
  NumberField,
  Popover,
  ScrollArea,
  TagsInput,
} from '@xenon-ui/solid'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, onTestFinished, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

/** Mounts a disposable fixture, records uncaught errors, and queries the body for portaled popups. */
function mount(children: () => JSX.Element) {
  const errors: string[] = []
  const report = (event: ErrorEvent) => {
    event.preventDefault()
    errors.push(event.message)
  }
  window.addEventListener('error', report)
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(children, container)
  onTestFinished(() => {
    try {
      dispose()
      flush()
    } finally {
      container.remove()
      window.removeEventListener('error', report)
    }
  })
  flush()
  return { errors, dispose, ...within(document.body) }
}
async function settle() {
  flush()
  await new Promise<void>((resolve) => setTimeout(resolve, 60))
  flush()
}
/** App-owned focus tracking that writes an ordinary signal from both focus events. */
function FocusTracker(props: { onChange(focused: boolean): void; children: JSX.Element }) {
  const [focused, setFocused] = createSignal(false)
  const track = (next: boolean) => {
    setFocused(next)
    props.onChange(next)
  }
  return (
    <div
      data-testid="tracker"
      data-focused={String(focused())}
      onFocusIn={() => track(true)}
      onFocusOut={() => track(false)}
    >
      {props.children}
    </div>
  )
}
function Details(props: { children?: JSX.Element }) {
  return (
    <Popover>
      <Popover.Trigger>Open details</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Content aria-label="Details">
            {props.children ?? <button type="button">Inside</button>}
          </Popover.Content>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover>
  )
}

test('popover.focus.7: Escape returns focus to the trigger through focus handlers that write signals', async () => {
  const change = vi.fn()
  const view = mount(() => (
    <FocusTracker onChange={change}>
      <Details />
    </FocusTracker>
  ))
  const trigger = view.getByRole('button', { name: 'Open details' })
  for (let index = 0; index < 2; index++) {
    await userEvent.click(trigger)
    await settle()
    expect(view.getByRole('button', { name: 'Inside' })).toHaveFocus()
    change.mockClear()
    await userEvent.keyboard('{Escape}')
    await settle()
    expect(view.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(change).toHaveBeenLastCalledWith(true)
    expect(view.getByTestId('tracker')).toHaveAttribute('data-focused', 'true')
  }
  expect(view.errors).toEqual([])
})

test('Escape commits a NumberField draft inside a popover', async () => {
  const change = vi.fn()
  const view = mount(() => (
    <Details>
      <NumberField defaultValue={1} onValueChange={change}>
        <NumberField.Input aria-label="Amount" />
      </NumberField>
    </Details>
  ))
  await userEvent.click(view.getByRole('button', { name: 'Open details' }))
  await settle()
  await userEvent.fill(view.getByRole('spinbutton'), '42')
  change.mockClear()
  await userEvent.keyboard('{Escape}')
  await settle()
  expect(view.queryByRole('dialog')).toBeNull()
  expect(change.mock.calls.map(([value]) => value)).toEqual([42])
  expect(view.errors).toEqual([])
})

test('Escape commits a TagsInput draft inside a popover', async () => {
  const change = vi.fn()
  const view = mount(() => (
    <Details>
      <TagsInput addOnBlur onValueChange={change}>
        <TagsInput.Input aria-label="Tags" />
      </TagsInput>
    </Details>
  ))
  await userEvent.click(view.getByRole('button', { name: 'Open details' }))
  await settle()
  await userEvent.fill(view.getByRole('textbox', { name: 'Tags' }), 'draft')
  await userEvent.keyboard('{Escape}')
  await settle()
  expect(view.queryByRole('dialog')).toBeNull()
  expect(change.mock.calls.map(([value]) => value)).toEqual([['draft']])
  expect(view.errors).toEqual([])
})

function ContextActions(props: { portal?: boolean }) {
  const positioner = () => (
    <ContextMenu.Positioner>
      <ContextMenu.Content aria-label="Row actions">
        <ContextMenu.Item>Copy</ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu.Positioner>
  )
  return (
    <ContextMenu>
      <ContextMenu.Trigger>Row</ContextMenu.Trigger>
      {props.portal ? <ContextMenu.Portal>{positioner()}</ContextMenu.Portal> : positioner()}
    </ContextMenu>
  )
}
const openRow = (view: ReturnType<typeof mount>) =>
  userEvent.click(view.getByText('Row'), { button: 'right' })
/** Overlays removed while open, with focus inside them. */
const surfaces: Record<
  string,
  { render(): JSX.Element; open?(view: ReturnType<typeof mount>): Promise<void>; role: string }
> = {
  Popover: {
    role: 'dialog',
    open: (view) => userEvent.click(view.getByRole('button', { name: 'Open details' })),
    render: () => <Details />,
  },
  Menubar: {
    role: 'menu',
    render: () => (
      <Menubar defaultValue="file">
        <Menubar.Menu value="file">
          <Menubar.Trigger>File</Menubar.Trigger>
          <Menubar.Positioner>
            <Menubar.Content>
              <Menubar.Item>New</Menubar.Item>
            </Menubar.Content>
          </Menubar.Positioner>
        </Menubar.Menu>
      </Menubar>
    ),
  },
  ContextMenu: { role: 'menu', open: openRow, render: () => <ContextActions /> },
  'portaled ContextMenu': { role: 'menu', open: openRow, render: () => <ContextActions portal /> },
  'Combobox with a popup input': {
    role: 'listbox',
    open: (view) => userEvent.click(view.getByRole('combobox', { name: 'Fruit' })),
    render: () => (
      <Combobox items={[{ value: 'a', label: 'Apple' }]} inputPlacement="popup">
        <Combobox.Trigger aria-label="Fruit">Choose</Combobox.Trigger>
        <Combobox.Positioner>
          <Combobox.Content>
            <Combobox.Input aria-label="Search fruit" />
            <Combobox.Viewport aria-label="Fruits" />
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    ),
  },
}

describe('removing an open overlay runs focus handlers that write signals', () => {
  for (const [name, surface] of Object.entries(surfaces))
    for (const removal of ['Show', 'dispose'] as const)
      test(`${name} removed by ${removal}`, async () => {
        const focus = vi.fn()
        const [shown, setShown] = createSignal(true)
        const [focuses, setFocuses] = createSignal(0)
        const view = mount(() => (
          <div
            data-testid="app"
            data-focuses={focuses()}
            onFocusIn={() => {
              setFocuses((count) => count + 1)
              focus()
            }}
          >
            <Show when={shown()}>{surface.render()}</Show>
          </div>
        ))
        await surface.open?.(view)
        await settle()
        expect(view.getByRole(surface.role)).toBeVisible()
        expect(document.activeElement?.closest('[popover]')).not.toBeNull()
        focus.mockClear()
        if (removal === 'Show') setShown(false)
        else view.dispose()
        await settle()
        expect(view.queryByRole(surface.role)).toBeNull()
        expect(focus).toHaveBeenCalled()
        expect(view.errors).toEqual([])
        if (removal === 'Show')
          expect(Number(view.getByTestId('app').dataset.focuses)).toBe(focuses())
      })
})

test('popover.focus.7: Escape returns focus to a trigger inside a ScrollArea', async () => {
  const view = mount(() => (
    <ScrollArea>
      <ScrollArea.Viewport aria-label="Scrollable" style={{ height: '120px', overflow: 'auto' }}>
        <ScrollArea.Content>
          <Details />
          <div style={{ height: '600px' }} />
        </ScrollArea.Content>
      </ScrollArea.Viewport>
    </ScrollArea>
  ))
  const trigger = view.getByRole('button', { name: 'Open details' })
  await userEvent.click(trigger)
  await settle()
  await userEvent.keyboard('{Escape}')
  await settle()
  expect(view.queryByRole('dialog')).toBeNull()
  expect(trigger).toHaveFocus()
  expect(view.errors).toEqual([])
})
