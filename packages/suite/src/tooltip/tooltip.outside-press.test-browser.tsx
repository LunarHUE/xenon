/**
 * A visible Tooltip must not stop an outside press from reaching the overlay
 * beneath it. Every case uses native pointer input, because the tooltip opens on
 * hover and closes on the same pointerdown that starts the outside gesture.
 */
import { Combobox } from '@xenon-ui/solid/combobox'
import { ContextMenu } from '@xenon-ui/solid/context-menu'
import { Dialog } from '@xenon-ui/solid/dialog'
import { Menu } from '@xenon-ui/solid/menu'
import { Popover } from '@xenon-ui/solid/popover'
import { Select } from '@xenon-ui/solid/select'
import { Tooltip } from '@xenon-ui/solid/tooltip'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { flush } from 'solid-js'
import { afterEach, expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups
    .splice(0)
    .reverse()
    .forEach((dispose) => dispose())
  flush()
})
/** Render with the pointer parked, so it cannot open a tooltip before the overlay. */
async function mount(children: () => JSX.Element) {
  const rest = document.createElement('div')
  Object.assign(rest.style, { position: 'fixed', inset: '300px auto auto 300px', padding: '30px' })
  document.body.append(rest)
  await userEvent.hover(rest)
  rest.remove()
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(children, container)
  cleanups.push(() => {
    dispose()
    container.remove()
  })
  flush()
}
const at = (left: string, top: string): JSX.CSSProperties => ({ position: 'fixed', left, top })
const get = (id: string) => document.getElementById(id)!
/** Whether the element is mounted and on screen. */
const shown = (id: string) => {
  flush()
  return !!document.getElementById(id)?.checkVisibility({ visibilityProperty: true })
}
const items = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
]

const overlays: Record<string, () => JSX.Element> = {
  Menu: () => (
    <Menu>
      <Menu.Trigger id="open" style={at('10px', '10px')}>
        Open
      </Menu.Trigger>
      <Menu.Positioner>
        <Menu.Content id="content">
          <Menu.Item>Alpha</Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
    </Menu>
  ),
  Popover: () => (
    <Popover>
      <Popover.Trigger id="open" style={at('10px', '10px')}>
        Open
      </Popover.Trigger>
      <Popover.Positioner>
        <Popover.Content id="content" aria-label="Panel">
          <button>Inside</button>
        </Popover.Content>
      </Popover.Positioner>
    </Popover>
  ),
  Select: () => (
    <Select items={items}>
      <Select.Trigger id="open" aria-label="Pick" style={at('10px', '10px')}>
        <Select.Value placeholder="Open" />
      </Select.Trigger>
      <Select.Positioner>
        <Select.Content id="content">
          <Select.Item value="a" />
          <Select.Item value="b" />
        </Select.Content>
      </Select.Positioner>
    </Select>
  ),
  Combobox: () => (
    <Combobox items={items}>
      <div style={at('10px', '10px')}>
        <Combobox.Input aria-label="Pick" />
        <Combobox.Trigger id="open">Open</Combobox.Trigger>
      </div>
      <Combobox.Positioner>
        <Combobox.Content id="content">
          <Combobox.Item value="a" />
          <Combobox.Item value="b" />
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox>
  ),
  Dialog: () => (
    <Dialog modal={false}>
      <Dialog.Trigger id="open" style={at('10px', '10px')}>
        Open
      </Dialog.Trigger>
      <Dialog.Content
        id="content"
        aria-label="Dialog"
        style={{ ...at('10px', '60px'), margin: '0' }}
      >
        <button>Inside</button>
      </Dialog.Content>
    </Dialog>
  ),
}

/** A tooltip-wrapped button and an empty target, both clear of every overlay. */
function Page(props: { overlay: () => JSX.Element; closeDelay?: number; target?: JSX.Element }) {
  return (
    <>
      {props.overlay()}
      <Tooltip openDelay={0} closeDelay={props.closeDelay}>
        {props.target ?? (
          <Tooltip.Trigger id="target" style={at('300px', '10px')}>
            Target
          </Tooltip.Trigger>
        )}
        <Tooltip.Positioner side="right">
          <Tooltip.Content id="tip">Hint</Tooltip.Content>
        </Tooltip.Positioner>
      </Tooltip>
      <div id="blank" style={{ ...at('300px', '300px'), width: '60px', height: '60px' }} />
    </>
  )
}
async function openBoth() {
  await userEvent.click(get('open'))
  await openTooltip()
}
/** Open the tooltip once the overlay beneath it is showing. */
async function openTooltip() {
  await expect.poll(() => shown('content')).toBe(true)
  // The tooltip must open second, so its layer sits above the overlay's.
  expect(shown('tip')).toBe(false)
  await userEvent.hover(get('target'))
  await expect.poll(() => shown('tip')).toBe(true)
  expect(shown('content')).toBe(true)
}

for (const [name, overlay] of Object.entries(overlays)) {
  test(`pressing the trigger of a visible tooltip closes an open ${name} tooltip.dismissal.5`, async () => {
    await mount(() => <Page overlay={overlay} />)
    await openBoth()
    await userEvent.click(get('target'))
    await expect.poll(() => shown('content')).toBe(false)
    await expect.poll(() => shown('tip')).toBe(false)
  })

  test(`pressing blank space under a lingering tooltip closes an open ${name} tooltip.dismissal.5`, async () => {
    // The long close delay keeps the tooltip up after the pointer leaves its trigger.
    await mount(() => <Page overlay={overlay} closeDelay={60_000} />)
    await openBoth()
    await userEvent.click(get('blank'))
    await expect.poll(() => shown('content')).toBe(false)
    expect(shown('tip')).toBe(true)
  })
}

test('closing a popover under a lingering tooltip returns focus to its trigger tooltip.dismissal.5', async () => {
  await mount(() => <Page overlay={overlays.Popover!} closeDelay={60_000} />)
  await openBoth()
  await userEvent.click(get('blank'))
  await expect.poll(() => shown('content')).toBe(false)
  await expect.poll(() => document.activeElement).toBe(get('open'))
})

test('a tooltip-wrapped popover trigger replaces the open popover popover.dismissal.5', async () => {
  await mount(() => (
    <Page
      overlay={overlays.Popover!}
      target={
        <Popover>
          <Tooltip.Trigger as={Popover.Trigger} id="target" style={at('300px', '10px')}>
            Target
          </Tooltip.Trigger>
          <Popover.Positioner>
            <Popover.Content id="second" aria-label="Second">
              Second
            </Popover.Content>
          </Popover.Positioner>
        </Popover>
      }
    />
  ))
  await openBoth()
  await userEvent.click(get('target'))
  await expect.poll(() => shown('content')).toBe(false)
  expect(shown('second')).toBe(true)
})

test('Escape closes only the tooltip above an open menu tooltip.dismissal.3', async () => {
  await mount(() => <Page overlay={overlays.Menu!} />)
  await openBoth()
  await userEvent.keyboard('{Escape}')
  await expect.poll(() => shown('tip')).toBe(false)
  expect(shown('content')).toBe(true)
})

test('right-clicking blank space under a lingering tooltip closes an open ContextMenu context-menu.dismissal.3', async () => {
  await mount(() => (
    <Page
      closeDelay={60_000}
      overlay={() => (
        <ContextMenu>
          <ContextMenu.Trigger id="open" style={at('10px', '10px')}>
            Region
          </ContextMenu.Trigger>
          <ContextMenu.Positioner>
            <ContextMenu.Content id="content">
              <ContextMenu.Item>Alpha</ContextMenu.Item>
            </ContextMenu.Content>
          </ContextMenu.Positioner>
        </ContextMenu>
      )}
    />
  ))
  await userEvent.click(get('open'), { button: 'right' })
  await openTooltip()
  await userEvent.click(get('blank'), { button: 'right' })
  await expect.poll(() => shown('content')).toBe(false)
  expect(shown('tip')).toBe(true)
})
