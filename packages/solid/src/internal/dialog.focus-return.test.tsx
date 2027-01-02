// Closing a dialog moves focus, which runs app focus and blur handlers that may
// write signals. Solid 2.0.6 rejects writes made while an onCleanup callback
// runs, and the pinned version accepts them, so track onCleanup directly.
import { cleanup, render } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { AlertDialog } from '../alert-dialog'
import { Command } from '../command'
import { Dialog } from '../dialog'
import { Drawer } from '../drawer'

const running = vi.hoisted(() => ({ cleanups: 0 }))
vi.mock('solid-js', async (importOriginal) => {
  const solid = await importOriginal<typeof import('solid-js')>()
  return {
    ...solid,
    onCleanup: (fn: () => void) =>
      solid.onCleanup(() => {
        running.cleanups++
        try {
          fn()
        } finally {
          running.cleanups--
        }
      }),
  }
})

afterEach(cleanup)

beforeAll(() => {
  // jsdom has no layout, and elements without a box cannot take focus.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    { width: 10, height: 10 },
  ] as unknown as DOMRectList)
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
})

interface Controlled {
  open: boolean
  onOpenChange(open: boolean): void
}
const surfaces: Record<string, (props: Controlled) => JSX.Element> = {
  Dialog: (props) => (
    <Dialog {...props}>
      <Dialog.Content aria-label="Editor">
        <button>Inside</button>
      </Dialog.Content>
    </Dialog>
  ),
  'Dialog.Viewport': (props) => (
    <Dialog {...props}>
      <Dialog.Viewport>
        <Dialog.Content aria-label="Editor">
          <button>Inside</button>
        </Dialog.Content>
      </Dialog.Viewport>
    </Dialog>
  ),
  AlertDialog: (props) => (
    <AlertDialog {...props}>
      <AlertDialog.Content aria-label="Confirm" aria-describedby="detail">
        <p id="detail">Detail</p>
        <button>Inside</button>
      </AlertDialog.Content>
    </AlertDialog>
  ),
  Drawer: (props) => (
    <Drawer {...props}>
      <Drawer.Content aria-label="Panel">
        <button>Inside</button>
      </Drawer.Content>
    </Drawer>
  ),
  'Command.Dialog': (props) => (
    <Command.Dialog {...props} label="Palette">
      <Command.Input aria-label="Search" />
    </Command.Dialog>
  ),
}

for (const [name, Surface] of Object.entries(surfaces))
  for (const path of ['close', 'unmount'] as const)
    test(`${name} ${path} moves focus outside onCleanup`, async () => {
      const [open, setOpen] = createSignal(false)
      const [shown, setShown] = createSignal(true)
      const [count, setCount] = createSignal(0)
      const seen: number[] = []
      const record = () => {
        seen.push(running.cleanups)
        setCount((n) => n + 1)
      }
      const { getByText } = render(() => (
        <>
          <button onFocus={record}>Opener</button>
          <Show when={shown()}>
            <Surface open={open()} onOpenChange={setOpen} />
          </Show>
        </>
      ))
      const opener = getByText('Opener')
      opener.focus()
      setOpen(true)
      flush()
      expect(document.activeElement?.closest('dialog')).toBeTruthy()
      seen.length = 0
      const before = count()

      if (path === 'close') setOpen(false)
      else setShown(false)
      flush()

      await vi.waitFor(() => expect(opener).toHaveFocus())
      flush()
      expect(seen).toEqual([0])
      expect(count()).toBe(before + 1)
    })
