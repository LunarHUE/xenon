// Focus restoration after a native modal session requires a browser.
import { AlertDialog } from '@xenon-ui/solid/alert-dialog'
import { Dialog } from '@xenon-ui/solid/dialog'
import { Drawer } from '@xenon-ui/solid/drawer'
import { Popover } from '@xenon-ui/solid/popover'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { Show, createSignal, flush } from 'solid-js'
import { expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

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
type View = ReturnType<typeof mount>
const button = (view: View, name: string) => view.getByRole('button', { name })

/** Click an opener, close with Escape, and wait for the session to end. */
async function openAndClose(view: View, name: string) {
  await userEvent.click(button(view, name))
  await expect.poll(() => document.activeElement?.closest('dialog')).toBeTruthy()
  await userEvent.keyboard('{Escape}')
  await expect.poll(() => document.querySelector('dialog[open]')).toBeNull()
}

const families = {
  Dialog: (open: () => boolean, setOpen: (open: boolean) => void) => (
    <Dialog open={open()} onOpenChange={setOpen}>
      <Dialog.Trigger>New item</Dialog.Trigger>
      <Dialog.Content aria-label="Invoice">
        <Dialog.Close>Done</Dialog.Close>
      </Dialog.Content>
    </Dialog>
  ),
  Drawer: (open: () => boolean, setOpen: (open: boolean) => void) => (
    <Drawer open={open()} onOpenChange={setOpen}>
      <Drawer.Trigger>New item</Drawer.Trigger>
      <Drawer.Content aria-label="Invoice">
        <Drawer.Close>Done</Drawer.Close>
      </Drawer.Content>
    </Drawer>
  ),
  AlertDialog: (open: () => boolean, setOpen: (open: boolean) => void) => (
    <AlertDialog open={open()} onOpenChange={setOpen}>
      <AlertDialog.Trigger>New item</AlertDialog.Trigger>
      <AlertDialog.Content aria-label="Invoice">
        <AlertDialog.Description>Delete this invoice?</AlertDialog.Description>
        <AlertDialog.Cancel>Done</AlertDialog.Cancel>
      </AlertDialog.Content>
    </AlertDialog>
  ),
}

for (const [kind, family] of Object.entries(families))
  test(`dialog.focus.2: controlled ${kind} returns focus to whichever button opened it`, async () => {
    const [open, setOpen] = createSignal(false)
    const view = mount(() => (
      <>
        <button onClick={(event) => (event.currentTarget.focus(), setOpen(true))}>
          Edit invoice
        </button>
        {family(open, setOpen)}
      </>
    ))
    // The Trigger is unused, then used, then stale from the previous opening.
    for (const name of ['Edit invoice', 'New item', 'Edit invoice']) {
      await openAndClose(view, name)
      await expect.poll(() => document.activeElement).toBe(button(view, name))
    }
  })

test('dialog.focus.2: a vetoed Trigger press does not claim focus from a later programmatic opening', async () => {
  const [open, setOpen] = createSignal(false)
  const view = mount(() => (
    <>
      <button onClick={(event) => (event.currentTarget.focus(), setOpen(true))}>
        Edit invoice
      </button>
      <Dialog open={open()} onOpenChange={(next) => !next && setOpen(false)}>
        <Dialog.Trigger>New item</Dialog.Trigger>
        <Dialog.Content aria-label="Invoice">
          <Dialog.Close>Done</Dialog.Close>
        </Dialog.Content>
      </Dialog>
    </>
  ))
  await userEvent.click(button(view, 'New item'))
  expect(view.queryByRole('dialog')).toBeNull()
  await openAndClose(view, 'Edit invoice')
  await expect.poll(() => document.activeElement).toBe(button(view, 'Edit invoice'))
})

test('dialog.focus.2: handle.open returns focus to the invoker, or to the trigger it names', async () => {
  const handle = Dialog.createHandle()
  const view = mount(() => (
    <>
      <button onClick={(event) => (event.currentTarget.focus(), handle.open())}>
        Edit invoice
      </button>
      <button onClick={(event) => (event.currentTarget.focus(), handle.open('new-item'))}>
        Create for me
      </button>
      <Dialog handle={handle}>
        <Dialog.Trigger id="new-item">New item</Dialog.Trigger>
        <Dialog.Content aria-label="Invoice">
          <Dialog.Close>Done</Dialog.Close>
        </Dialog.Content>
      </Dialog>
    </>
  ))
  await openAndClose(view, 'Edit invoice')
  await expect.poll(() => document.activeElement).toBe(button(view, 'Edit invoice'))
  await openAndClose(view, 'Create for me')
  await expect.poll(() => document.activeElement).toBe(button(view, 'New item'))
})

test('dialog.focus.3: focus falls back to the Trigger when the invoking element is gone', async () => {
  const [open, setOpen] = createSignal(false)
  const view = mount(() => (
    <>
      <Show when={!open()}>
        <button onClick={() => setOpen(true)}>Edit invoice</button>
      </Show>
      {families.Dialog(open, setOpen)}
    </>
  ))
  const trigger = button(view, 'New item')
  await openAndClose(view, 'Edit invoice')
  await expect.poll(() => document.activeElement).toBe(trigger)
})

test('dialog.focus.20: a closed Popover action returns focus to the Popover trigger, not an unused Dialog.Trigger', async () => {
  const [popover, setPopover] = createSignal(false)
  const [open, setOpen] = createSignal(false)
  const view = mount(() => (
    <>
      <Popover open={popover()} onOpenChange={setPopover}>
        <Popover.Trigger>Actions</Popover.Trigger>
        <Popover.Positioner>
          <Popover.Content aria-label="Actions">
            <button
              onClick={() => {
                setPopover(false)
                setOpen(true)
              }}
            >
              Edit invoice
            </button>
          </Popover.Content>
        </Popover.Positioner>
      </Popover>
      {families.Dialog(open, setOpen)}
    </>
  ))
  await userEvent.click(button(view, 'Actions'))
  await expect.poll(() => document.activeElement).toBe(button(view, 'Edit invoice'))
  await openAndClose(view, 'Edit invoice')
  await expect.poll(() => document.activeElement).toBe(button(view, 'Actions'))
})
