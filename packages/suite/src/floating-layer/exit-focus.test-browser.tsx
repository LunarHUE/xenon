/** Closing a nonmodal popup returns focus at once, while its CSS exit animation still plays. */
import { ContextMenu, Menu, Popover } from '@xenon-ui/solid'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { flush } from 'solid-js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

/** Mount with an exit animation long enough to interact with the page while it plays. */
function mount(children: () => JSX.Element) {
  const container = document.createElement('div')
  const style = document.createElement('style')
  style.textContent = `
    @keyframes exitFocus { from { opacity: 1 } to { opacity: 0 } }
    [data-popup][data-state=closed] { animation: exitFocus 60s linear; }
  `
  document.body.append(style, container)
  const dispose = render(children, container)
  onTestFinished(() => {
    dispose()
    flush()
    container.remove()
    style.remove()
  })
  flush()
  return within(document.body)
}
async function focused(element: HTMLElement) {
  await expect
    .poll(() => {
      flush()
      return document.activeElement
    })
    .toBe(element)
}
function expectExiting(popup: HTMLElement) {
  expect(popup).toBeInTheDocument()
  expect(popup).toHaveAttribute('data-state', 'closed')
}
function Details() {
  return (
    <>
      <Popover>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Content data-popup aria-label="Popup">
              <Popover.Close>Close</Popover.Close>
            </Popover.Content>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover>
      <button type="button">After</button>
    </>
  )
}
function Actions() {
  return (
    <Menu>
      <Menu.Trigger>Open</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Content data-popup aria-label="Popup">
            <Menu.Item>Rename</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger>Export</Menu.SubTrigger>
              <Menu.Positioner>
                <Menu.Content data-popup aria-label="Formats">
                  <Menu.Item>PDF</Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu>
  )
}

test('popover.keyboard.2: Escape returns focus during the exit animation and Enter works at once', async () => {
  const view = mount(() => <Details />)
  const trigger = view.getByRole('button', { name: 'Open' })
  await userEvent.click(trigger)
  await focused(await view.findByRole('button', { name: 'Close popover' }))
  const popup = view.getByRole('dialog')
  await userEvent.keyboard('{Escape}')
  await focused(trigger)
  expectExiting(popup)
  await userEvent.keyboard('{Enter}')
  await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('true')
})

test('popover.pointer.2: Close returns focus during the exit animation', async () => {
  const view = mount(() => <Details />)
  const trigger = view.getByRole('button', { name: 'Open' })
  await userEvent.click(trigger)
  const close = await view.findByRole('button', { name: 'Close popover' })
  await focused(close)
  const popup = view.getByRole('dialog')
  await userEvent.click(close)
  await focused(trigger)
  expectExiting(popup)
})

test('popover.keyboard.2: finishing the exit leaves focus where Tab moved it', async () => {
  const view = mount(() => <Details />)
  const trigger = view.getByRole('button', { name: 'Open' })
  await userEvent.click(trigger)
  await focused(await view.findByRole('button', { name: 'Close popover' }))
  const popup = view.getByRole('dialog')
  await userEvent.keyboard('{Escape}')
  await focused(trigger)
  const after = view.getByRole('button', { name: 'After' })
  await userEvent.keyboard('{Tab}')
  await focused(after)
  expectExiting(popup)
  for (const animation of popup.getAnimations()) animation.finish()
  await expect.poll(() => popup.isConnected).toBe(false)
  expect(after).toHaveFocus()
})

test('menu.animation.6: Escape returns focus to the menu trigger before the exit animation ends', async () => {
  const view = mount(() => <Actions />)
  const trigger = view.getByRole('button', { name: 'Open' })
  await userEvent.click(trigger)
  await focused(view.getByRole('menuitem', { name: 'Rename' }))
  const popup = view.getByRole('menu')
  await userEvent.keyboard('{Escape}')
  await focused(trigger)
  expectExiting(popup)
  await userEvent.keyboard('{Enter}')
  await focused(view.getByRole('menuitem', { name: 'Rename' }))
})

test('menu.animation.6: activating a submenu item returns focus to the root trigger during exit', async () => {
  const view = mount(() => <Actions />)
  const trigger = view.getByRole('button', { name: 'Open' })
  await userEvent.click(trigger)
  await focused(view.getByRole('menuitem', { name: 'Rename' }))
  await userEvent.keyboard('{ArrowDown}{ArrowRight}')
  await focused(view.getByRole('menuitem', { name: 'PDF' }))
  const popup = view.getByRole('menu', { name: 'Popup' })
  await userEvent.keyboard('{Enter}')
  await focused(trigger)
  expectExiting(popup)
})

test('menu.animation.6: Escape returns focus to the context menu trigger before the exit animation ends', async () => {
  const keydown = vi.fn()
  const view = mount(() => (
    <ContextMenu>
      <ContextMenu.Trigger tabindex="0" onKeyDown={keydown}>
        Row
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Content data-popup aria-label="Popup">
            <ContextMenu.Item>Rename</ContextMenu.Item>
          </ContextMenu.Content>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu>
  ))
  const trigger = view.getByText('Row')
  await userEvent.click(trigger, { button: 'right' })
  await expect
    .poll(() => {
      flush()
      return document.activeElement?.closest('[role=menu]') ?? null
    })
    .not.toBeNull()
  const popup = view.getByRole('menu')
  await userEvent.keyboard('{Escape}')
  await focused(trigger)
  expectExiting(popup)
  keydown.mockClear()
  await userEvent.keyboard('{Enter}')
  expect(keydown).toHaveBeenCalledOnce()
})
