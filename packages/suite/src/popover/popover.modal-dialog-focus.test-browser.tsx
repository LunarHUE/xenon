import { render } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { Show, createSignal, flush } from 'solid-js'
import { expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { Dialog, Popover } from '@xenon-ui/solid'

type Fixture = {
  portal?: boolean
  viewport?: boolean
  exit?: boolean
  finalFocus?: boolean
}

/** Opens a modal dialog whose first tab stop is not the popover trigger, then the popover. */
async function open(options: Fixture) {
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(() => {
    const [second, setSecond] = createSignal<HTMLInputElement>()
    const popup = () => (
      <Popover.Positioner>
        <Popover.Content class={options.exit ? 'help-exit' : undefined}>
          <Popover.Title>Help details</Popover.Title>
          <button type="button">Inside</button>
          <Popover.Close>Close help</Popover.Close>
        </Popover.Content>
      </Popover.Positioner>
    )
    const body = () => (
      <Dialog.Content>
        <Dialog.Title>Edit</Dialog.Title>
        <input aria-label="First" />
        <input aria-label="Second" ref={setSecond} />
        <Popover finalFocus={options.finalFocus ? second() : undefined}>
          <Popover.Trigger>Help</Popover.Trigger>
          <Show when={options.portal} fallback={popup()}>
            <Popover.Portal>{popup()}</Popover.Portal>
          </Show>
        </Popover>
      </Dialog.Content>
    )
    return (
      <>
        <style>{`
          .help-exit[data-closed] { animation: help-exit 150ms linear }
          @keyframes help-exit { to { opacity: 0 } }
        `}</style>
        <Dialog>
          <Dialog.Trigger>Edit profile</Dialog.Trigger>
          <Dialog.Portal>
            <Show when={options.viewport} fallback={body()}>
              <Dialog.Viewport>{body()}</Dialog.Viewport>
            </Show>
          </Dialog.Portal>
        </Dialog>
      </>
    )
  }, container)
  onTestFinished(() => {
    dispose()
    container.remove()
    flush()
  })
  flush()
  const page = within(document.body)
  await userEvent.click(page.getByRole('button', { name: 'Edit profile' }))
  await expect.poll(() => page.queryByRole('textbox', { name: 'First' })).toHaveFocus()
  await userEvent.click(page.getByRole('button', { name: 'Help' }))
  await expect.poll(() => page.queryByRole('button', { name: 'Inside' })).toHaveFocus()
  return page
}

for (const portal of [true, false])
  for (const viewport of [true, false])
    for (const exit of [true, false]) {
      const shape = `${portal ? 'portalled' : 'inline'} popover in a modal dialog ${viewport ? 'viewport' : 'content'}${exit ? ' with an exit animation' : ''}`

      test(`popover.keyboard.2: Escape returns focus to the trigger of a ${shape}`, async () => {
        const page = await open({ portal, viewport, exit })
        const visited: string[] = []
        const first = page.getByRole('textbox', { name: 'First' })
        first.addEventListener('focus', () => visited.push('First'))
        await userEvent.keyboard('{Escape}')
        await expect.poll(() => page.queryByText('Help details')).toBeNull()
        expect(page.getByRole('button', { name: 'Help' })).toHaveFocus()
        expect(visited).toEqual([])
        expect(page.getByRole('dialog', { name: 'Edit' })).toBeVisible()
      })

      test(`popover.pointer.2: Close returns focus to the trigger of a ${shape}`, async () => {
        const page = await open({ portal, viewport, exit })
        await userEvent.click(page.getByText('Close help'))
        await expect.poll(() => page.queryByText('Help details')).toBeNull()
        expect(page.getByRole('button', { name: 'Help' })).toHaveFocus()
      })
    }

test('popover.focus.8: closing inside a modal dialog focuses finalFocus', async () => {
  const page = await open({ portal: true, finalFocus: true })
  await userEvent.keyboard('{Escape}')
  await expect.poll(() => page.queryByText('Help details')).toBeNull()
  expect(page.getByRole('textbox', { name: 'Second' })).toHaveFocus()
})
