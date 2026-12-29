// Real exit transitions and native pointer and keyboard focus require a browser.
import { Popover } from '@xenon-ui/solid/popover'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { createSignal, flush } from 'solid-js'
import { expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

function mount(children: () => JSX.Element) {
  const container = document.createElement('div')
  const style = document.createElement('style')
  style.textContent = `
    .reopen-focus { opacity: 1; transition: opacity 60s linear; }
    .reopen-focus[data-state='closed'] { opacity: 0; }
  `
  document.body.append(style, container)
  const dispose = render(children, container)
  onTestFinished(() => {
    dispose()
    container.remove()
    style.remove()
    flush()
  })
  flush()
  return { container, style, ...within(container) }
}

for (const setup of ['default focus', 'initialFocus', 'forceMount'] as const) {
  for (const activation of ['click', 'Enter'] as const) {
    test(`popover.focus.13: reopening with ${activation} during the exit moves focus back inside (${setup})`, async () => {
      const [field, setField] = createSignal<HTMLElement | undefined>(undefined, {
        ownedWrite: true,
      })
      const explicit = setup === 'initialFocus'
      const view = mount(() => (
        <Popover initialFocus={explicit ? field() : undefined} forceMount={setup === 'forceMount'}>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Positioner>
            <Popover.Content class="reopen-focus" aria-label="Editor">
              {explicit && <button>First action</button>}
              <input aria-label="Name" ref={setField} />
            </Popover.Content>
          </Popover.Positioner>
        </Popover>
      ))
      const trigger = view.getByRole('button', { name: 'Toggle' })
      const surface = () => view.container.querySelector<HTMLElement>('.reopen-focus')
      const input = () => surface()?.querySelector('input')
      const press = async () => {
        if (activation === 'click') return userEvent.click(trigger)
        trigger.focus()
        await userEvent.keyboard('{Enter}')
      }

      await press()
      await expect.poll(() => !!input() && document.activeElement === input()).toBe(true)
      const opened = surface()
      await press()
      await expect.poll(() => surface()?.dataset.state).toBe('closed')
      await expect.poll(() => surface()!.getAnimations().length).toBeGreaterThan(0)
      expect(trigger).toHaveFocus()

      await press()
      await expect.poll(() => surface()?.dataset.state).toBe('open')
      // The same surface proves the reopen landed before the exit finished.
      expect(surface()).toBe(opened)
      await expect.poll(() => document.activeElement).toBe(input())
      await userEvent.keyboard('typed')
      expect(input()).toHaveValue('typed')

      // Focus returns when the exit ends, which still takes a few frames without the transition.
      view.style.remove()
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => document.activeElement, { timeout: 5_000 }).toBe(trigger)
    })
  }
}

test('popover.focus.13: reopening from another trigger during the exit moves focus back inside', async () => {
  const view = mount(() => (
    <Popover>
      <Popover.Trigger>First</Popover.Trigger>
      <Popover.Trigger style={{ 'margin-left': '200px' }}>Second</Popover.Trigger>
      <Popover.Positioner>
        <Popover.Content class="reopen-focus" aria-label="Editor">
          <input aria-label="Name" />
        </Popover.Content>
      </Popover.Positioner>
    </Popover>
  ))
  const first = view.getByRole('button', { name: 'First' })
  await userEvent.click(first)
  const input = view.getByRole('textbox', { name: 'Name' })
  await expect.poll(() => document.activeElement).toBe(input)
  await userEvent.click(first)
  await expect.poll(() => input.parentElement!.dataset.state).toBe('closed')
  await userEvent.click(view.getByRole('button', { name: 'Second' }))
  await expect.poll(() => document.activeElement).toBe(input)
  await userEvent.keyboard('typed')
  expect(input).toHaveValue('typed')
})

test('popover.focus.6: reopening during the exit leaves focus on the trigger when initial focus is off', async () => {
  const view = mount(() => (
    <Popover initialFocus={false}>
      <Popover.Trigger>Toggle</Popover.Trigger>
      <Popover.Positioner>
        <Popover.Content class="reopen-focus" aria-label="Editor">
          <input aria-label="Name" />
        </Popover.Content>
      </Popover.Positioner>
    </Popover>
  ))
  const trigger = view.getByRole('button', { name: 'Toggle' })
  await userEvent.click(trigger)
  const content = view.getByRole('dialog', { name: 'Editor' })
  await expect.poll(() => getComputedStyle(content).visibility).toBe('visible')
  await userEvent.click(trigger)
  await expect.poll(() => content.dataset.state).toBe('closed')
  await userEvent.click(trigger)
  await expect.poll(() => content.dataset.state).toBe('open')
  expect(trigger).toHaveFocus()
})
