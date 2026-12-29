// Native close() and focus() run app handlers synchronously, which needs a browser.
import { Command } from '@xenon-ui/solid/command'
import { Dialog } from '@xenon-ui/solid/dialog'
import { NumberField } from '@xenon-ui/solid/number-field'
import { TagsInput } from '@xenon-ui/solid/tags-input'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'

const cleanups: (() => void)[] = []
let errors: string[] = []
const onError = (event: ErrorEvent) => {
  errors.push(event.message)
  event.preventDefault()
}
beforeEach(() => {
  errors = []
  window.addEventListener('error', onError)
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup()
  flush()
  window.removeEventListener('error', onError)
})
function mount(children: () => JSX.Element) {
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(children, container)
  cleanups.push(() => {
    dispose()
    container.remove()
  })
  flush()
  return { dispose, ...within(container) }
}

for (const kind of ['Dialog', 'Command.Dialog'] as const)
  for (const path of ['Escape', 'controlled close', 'unmount', 'dispose'] as const)
    test(`dialog.focus.2: ${kind} ${path} returns focus to an opener whose focus handler writes a signal`, async () => {
      const [open, setOpen] = createSignal(false)
      const [shown, setShown] = createSignal(true)
      const [count, setCount] = createSignal(0)
      let fired = 0
      const record = () => {
        fired++
        setCount((n) => n + 1)
      }
      const view = mount(() => (
        <>
          <button onFocus={record} onFocusIn={record} onClick={() => setOpen(true)}>
            Open
          </button>
          <Show when={shown()}>
            <Show
              when={kind === 'Dialog'}
              fallback={
                <Command.Dialog open={open()} onOpenChange={setOpen} label="Palette">
                  <Command.Input aria-label="Search" />
                </Command.Dialog>
              }
            >
              <Dialog open={open()} onOpenChange={setOpen}>
                <Dialog.Content aria-label="Editor">
                  <button>Inside</button>
                </Dialog.Content>
              </Dialog>
            </Show>
          </Show>
        </>
      ))
      const opener = view.getByRole('button', { name: 'Open' })
      await userEvent.click(opener)
      await expect.poll(() => document.activeElement?.closest('dialog')).toBeTruthy()
      flush()
      const before = fired

      if (path === 'Escape') await userEvent.keyboard('{Escape}')
      else if (path === 'controlled close') setOpen(false)
      else if (path === 'unmount') setShown(false)
      else view.dispose()
      flush()

      if (path !== 'dispose') await expect.element(opener).toHaveFocus()
      expect(errors).toEqual([])
      if (path !== 'dispose') expect(fired).toBeGreaterThan(before)
      expect(count()).toBe(fired)
    })

test('dialog.focus.2: Dialog.Trigger focus handlers can write signals when Close returns focus', async () => {
  const [count, setCount] = createSignal(0)
  const view = mount(() => (
    <Dialog>
      <Dialog.Trigger onFocus={() => setCount((n) => n + 1)}>Open</Dialog.Trigger>
      <Dialog.Content aria-label="Editor">
        <Dialog.Close>Close</Dialog.Close>
      </Dialog.Content>
    </Dialog>
  ))
  const trigger = view.getByRole('button', { name: 'Open' })
  await userEvent.click(trigger)
  const close = view.getByRole('button', { name: 'Close' })
  await expect.element(close).toHaveFocus()
  const before = count()
  await userEvent.click(close)
  await expect.element(trigger).toHaveFocus()
  flush()
  expect(errors).toEqual([])
  expect(count()).toBeGreaterThan(before)
})

test('dialog.focus.2: Escape commits an uncommitted NumberField draft before focus returns', async () => {
  const [value, setValue] = createSignal<number | null>(1)
  const view = mount(() => (
    <Dialog>
      <Dialog.Trigger>Open</Dialog.Trigger>
      <Dialog.Content aria-label="Editor">
        <NumberField value={value()} onValueChange={setValue}>
          <NumberField.Input aria-label="Amount" />
        </NumberField>
      </Dialog.Content>
    </Dialog>
  ))
  await userEvent.click(view.getByRole('button', { name: 'Open' }))
  await userEvent.fill(view.getByLabelText('Amount'), '42')
  await userEvent.keyboard('{Escape}')
  await expect.element(view.getByRole('button', { name: 'Open' })).toHaveFocus()
  flush()
  expect(errors).toEqual([])
  expect(value()).toBe(42)
})

test('dialog.focus.2: Escape commits an uncommitted TagsInput draft before focus returns', async () => {
  const [value, setValue] = createSignal<string[]>([])
  const view = mount(() => (
    <Dialog>
      <Dialog.Trigger>Open</Dialog.Trigger>
      <Dialog.Content aria-label="Editor">
        <TagsInput value={value()} onValueChange={setValue} addOnBlur>
          <TagsInput.Input aria-label="Tags" />
        </TagsInput>
      </Dialog.Content>
    </Dialog>
  ))
  await userEvent.click(view.getByRole('button', { name: 'Open' }))
  await userEvent.fill(view.getByLabelText('Tags'), 'draft')
  await userEvent.keyboard('{Escape}')
  await expect.element(view.getByRole('button', { name: 'Open' })).toHaveFocus()
  flush()
  expect(errors).toEqual([])
  expect(value()).toEqual(['draft'])
})

test('dialog.focus.2: Command.Dialog returns focus to TagsInput.Input without errors', async () => {
  const [open, setOpen] = createSignal(false)
  const view = mount(() => (
    <>
      <TagsInput>
        <TagsInput.Input aria-label="Tags" />
      </TagsInput>
      <Command.Dialog open={open()} onOpenChange={setOpen} label="Palette">
        <Command.Input aria-label="Search" />
      </Command.Dialog>
    </>
  ))
  const input = view.getByLabelText('Tags')
  await userEvent.click(input)
  setOpen(true)
  flush()
  await expect.poll(() => document.activeElement?.closest('dialog')).toBeTruthy()
  await userEvent.keyboard('{Escape}')
  await expect.element(input).toHaveFocus()
  flush()
  expect(errors).toEqual([])
})
