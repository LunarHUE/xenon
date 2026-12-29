import { render } from '@solidjs/web'
import { Command, useCommand } from '@xenon-ui/solid/command'
import { flush, Show } from 'solid-js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

function Items() {
  const command = useCommand()
  return (
    <Show
      when={command.page() === 'themes'}
      fallback={
        <Command.Item
          value="theme"
          shortcut="Control+Shift+Y"
          onSelect={() => command.pushPage('themes')}
        >
          Change theme
        </Command.Item>
      }
    >
      <Command.Item value="dark">Dark</Command.Item>
    </Show>
  )
}

async function setup() {
  const container = document.createElement('div')
  document.body.append(container)
  const change = vi.fn()
  const dispose = render(
    () => (
      <Command.Dialog defaultOpen onOpenChange={change}>
        <Command.Input aria-label="Search" />
        <Command.List>
          <Items />
        </Command.List>
      </Command.Dialog>
    ),
    container
  )
  onTestFinished(() => {
    dispose()
    container.remove()
    flush()
  })
  flush()
  const input = () => document.querySelector<HTMLInputElement>('[role="combobox"]')
  await expect.poll(() => input() !== null && document.activeElement === input()).toBe(true)
  const option = (value: string) =>
    document.querySelector<HTMLElement>(`[role="option"][data-value="${value}"]`)
  return { change, input, option }
}

test.each([
  ['click', (option: HTMLElement) => userEvent.click(option)],
  ['Enter', () => userEvent.keyboard('{Enter}')],
  ['its shortcut', () => userEvent.keyboard('{Control>}{Shift>}y{/Shift}{/Control}')],
])('an item that opens a page with %s keeps the dialog open', async (_, choose) => {
  const s = await setup()
  await choose(s.option('theme')!)
  await expect.poll(() => s.option('dark')).not.toBeNull()
  expect(s.change).not.toHaveBeenCalled()
  expect(document.querySelector('dialog')!.open).toBe(true)
  expect(document.activeElement).toBe(s.input())
  await expect
    .poll(() => s.input()!.getAttribute('aria-activedescendant'))
    .toBe(s.option('dark')!.id)

  await userEvent.keyboard('{Enter}')
  await expect.poll(() => document.querySelector('dialog')).toBeNull()
  expect(s.change.mock.calls).toEqual([[false]])
})
