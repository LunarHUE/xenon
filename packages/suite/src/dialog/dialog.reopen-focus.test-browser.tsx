// Real exit transitions and native pointer and keyboard focus require a browser.
import { Dialog } from '@xenon-ui/solid/dialog'
import { Drawer } from '@xenon-ui/solid/drawer'
import { render } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { createSignal, flush } from 'solid-js'
import { expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

for (const [name, Family, viewport] of [
  ['Dialog', Dialog, false],
  ['Dialog in a Viewport', Dialog, true],
  ['Drawer', Drawer, false],
] as const) {
  for (const activation of ['click', 'Enter'] as const) {
    test(`dialog.focus.19: reopening a nonmodal ${name} with ${activation} during its exit moves focus back inside`, async () => {
      const [field, setField] = createSignal<HTMLElement | undefined>(undefined, {
        ownedWrite: true,
      })
      const container = document.createElement('div')
      const style = document.createElement('style')
      style.textContent = `
        .reopen-focus { opacity: 1; transition: opacity 60s linear; }
        .reopen-focus[data-state='closed'] { opacity: 0; }
      `
      document.body.append(style, container)
      const content = () => (
        <Family.Content
          class="reopen-focus"
          aria-label="Editor"
          style={{ position: 'fixed', top: '200px', left: '0', margin: '0' }}
        >
          <button>First action</button>
          <input aria-label="Name" ref={setField} />
        </Family.Content>
      )
      const dispose = render(
        () => (
          <Family modal={false} initialFocus={field()}>
            <Family.Trigger>Toggle</Family.Trigger>
            {viewport ? <Family.Viewport>{content()}</Family.Viewport> : content()}
          </Family>
        ),
        container
      )
      onTestFinished(() => {
        dispose()
        container.remove()
        style.remove()
        flush()
      })
      flush()
      const trigger = within(container).getByRole('button', { name: 'Toggle' })
      const surface = () => container.querySelector<HTMLElement>('.reopen-focus')
      const input = () => surface()?.querySelector('input')
      const press = async () => {
        if (activation === 'click') return userEvent.click(trigger)
        trigger.focus()
        await userEvent.keyboard('{Enter}')
      }

      await press()
      await expect.poll(() => !!input() && document.activeElement === input()).toBe(true)
      const opened = surface()
      // Trigger only opens. A click on it closes as an outside press; Enter needs Escape.
      if (activation === 'click') await press()
      else await userEvent.keyboard('{Escape}')
      await expect.poll(() => surface()?.dataset.state).toBe('closed')
      await expect.poll(() => surface()!.getAnimations().length).toBeGreaterThan(0)

      await press()
      await expect.poll(() => surface()?.dataset.state).toBe('open')
      // The same surface proves the reopen landed before the exit finished.
      expect(surface()).toBe(opened)
      await expect.poll(() => document.activeElement).toBe(input())
      await userEvent.keyboard('typed')
      expect(input()).toHaveValue('typed')

      // Without the transition, the last close ends its session at once.
      style.remove()
      await userEvent.keyboard('{Escape}')
      await expect.poll(surface).toBeNull()
      expect(trigger).toHaveFocus()
    })
  }
}
