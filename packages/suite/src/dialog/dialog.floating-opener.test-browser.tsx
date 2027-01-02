/**
 * A Dialog opened from inside a popup outlives the control that opened it.
 * Closing the Dialog must return focus to the popup's own trigger.
 */
import { Dialog, Menu, Popover } from '@xenon-ui/solid'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { createSignal, flush } from 'solid-js'
import { expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

/** Mounts a disposable fixture with a short popup exit animation available as `.exit`. */
function mount(children: () => JSX.Element) {
  const container = document.createElement('div')
  const style = document.createElement('style')
  style.textContent = `
    @keyframes popup-exit { to { opacity: 0 } }
    .exit[data-state='closed'] { animation: popup-exit 100ms }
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
function RenameDialog(props: { open: boolean; onOpenChange(open: boolean): void }) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content>
          <Dialog.Title>Rename file</Dialog.Title>
          <input aria-label="Name" />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  )
}
/** Waits for the popup to unmount under the open Dialog, then closes the Dialog with Escape. */
async function escapeDialog(view: ReturnType<typeof mount>) {
  await expect.poll(() => view.queryByText('Rename')).toBeNull()
  await expect.poll(() => document.activeElement).toBe(view.getByLabelText('Name'))
  await userEvent.keyboard('{Escape}')
  await expect.poll(() => view.queryByLabelText('Name')).toBeNull()
}

for (const animated of [false, true])
  for (const order of ['popover closes first', 'dialog opens first'] as const)
    for (const input of ['pointer', 'keyboard'] as const)
      test(`nested-overlay-ordering.focus.3, dialog.focus.3: a Popover action returns Dialog focus to the Popover trigger (${order}, ${input}${animated ? ', exit animation' : ''})`, async () => {
        const [popover, setPopover] = createSignal(false)
        const [dialog, setDialog] = createSignal(false)
        const rename = () => {
          if (order === 'dialog opens first') setDialog(true)
          setPopover(false)
          setDialog(true)
        }
        const view = mount(() => (
          <>
            <Popover open={popover()} onOpenChange={setPopover}>
              <Popover.Trigger>Actions</Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Content aria-label="Actions" class={animated ? 'exit' : ''}>
                    <button type="button" onClick={rename}>
                      Rename
                    </button>
                  </Popover.Content>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover>
            <RenameDialog open={dialog()} onOpenChange={setDialog} />
          </>
        ))
        const trigger = view.getByRole('button', { name: 'Actions' })
        for (let round = 0; round < 2; round++) {
          if (input === 'pointer') await userEvent.click(trigger)
          else {
            trigger.focus()
            await userEvent.keyboard('{Enter}')
          }
          const action = await view.findByRole('button', { name: 'Rename' })
          await expect.poll(() => document.activeElement).toBe(action)
          if (input === 'pointer') await userEvent.click(action)
          else await userEvent.keyboard('{Enter}')
          await escapeDialog(view)
          await expect.poll(() => document.activeElement).toBe(trigger)
        }
      })

for (const animated of [false, true])
  for (const submenu of [false, true])
    test(`dialog.focus.20: a ${submenu ? 'submenu' : 'Menu'} item returns Dialog focus to the Menu trigger${animated ? ' after an exit animation' : ''}`, async () => {
      const [dialog, setDialog] = createSignal(false)
      const className = animated ? 'exit' : ''
      const item = () => <Menu.Item onSelect={() => setDialog(true)}>Rename</Menu.Item>
      const view = mount(() => (
        <>
          <Menu>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Content class={className}>
                  {submenu ? (
                    <Menu.Sub>
                      <Menu.SubTrigger>More</Menu.SubTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Content class={className}>{item()}</Menu.Content>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.Sub>
                  ) : (
                    item()
                  )}
                </Menu.Content>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu>
          <RenameDialog open={dialog()} onOpenChange={setDialog} />
        </>
      ))
      const trigger = view.getByRole('button', { name: 'Actions' })
      trigger.focus()
      await userEvent.keyboard('{Enter}')
      if (submenu) {
        await expect.poll(() => document.activeElement?.textContent).toBe('More')
        await userEvent.keyboard('{ArrowRight}')
      }
      await expect.poll(() => document.activeElement?.textContent).toBe('Rename')
      await userEvent.keyboard('{Enter}')
      await escapeDialog(view)
      await expect.poll(() => document.activeElement).toBe(trigger)
    })

test('a Popover that stays open under the Dialog gets focus back on its action', async () => {
  const [dialog, setDialog] = createSignal(false)
  const view = mount(() => (
    <Popover>
      <Popover.Trigger>Actions</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Content aria-label="Actions">
            <button type="button" onClick={() => setDialog(true)}>
              Rename
            </button>
            <RenameDialog open={dialog()} onOpenChange={setDialog} />
          </Popover.Content>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover>
  ))
  await userEvent.click(view.getByRole('button', { name: 'Actions' }))
  const action = await view.findByRole('button', { name: 'Rename' })
  await userEvent.click(action)
  await expect.poll(() => document.activeElement).toBe(view.getByLabelText('Name'))
  await userEvent.keyboard('{Escape}')
  await expect.poll(() => view.queryByLabelText('Name')).toBeNull()
  await expect.poll(() => document.activeElement).toBe(action)
})
