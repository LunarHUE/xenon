import { render } from '@solidjs/web'
import { Command, useCommand } from '@xenon-ui/solid/command'
import type { CommandDialogProps } from '@xenon-ui/solid/command'
import { Dialog } from '@xenon-ui/solid/dialog'
import { createSignal, flush, Show } from 'solid-js'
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

async function setup(contentProps?: CommandDialogProps['contentProps']) {
  const container = document.createElement('div')
  document.body.append(container)
  const change = vi.fn()
  const dispose = render(
    () => (
      <Command.Dialog defaultOpen onOpenChange={change} contentProps={contentProps}>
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

test.each([
  ['a controlled', true],
  ['an uncontrolled', false],
])(
  'reopening %s dialog during its exit transition starts a fresh palette',
  async (_, controlled) => {
    const container = document.createElement('div')
    const style = document.createElement('style')
    style.textContent = `
      .reopen-exit { opacity: 1; transition: opacity 2s linear; }
      .reopen-exit[data-state='closed'] { opacity: 0; }
    `
    document.body.append(style, container)
    const [open, setOpen] = createSignal(false)
    const handle = Dialog.createHandle()
    function Pages() {
      const command = useCommand()
      return (
        <>
          <button onClick={() => command.pushPage('sub')}>Push page</button>
          <output>{command.pages().join('/')}</output>
        </>
      )
    }
    const dispose = render(
      () => (
        <>
          <button id="opener">Opener</button>
          <Command.Dialog
            handle={handle}
            open={controlled ? open() : undefined}
            onOpenChange={setOpen}
            contentProps={{ class: 'reopen-exit' }}
          >
            <Pages />
            <Command.Input aria-label="Search" />
            <Command.List>
              <Command.Item value="apple">Apple</Command.Item>
              <Command.Item value="banana">Banana</Command.Item>
            </Command.List>
          </Command.Dialog>
        </>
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
    const input = () => document.querySelector<HTMLInputElement>('[role="combobox"]')
    const content = () => document.querySelector<HTMLElement>('.reopen-exit')
    const pages = () => document.querySelector('output')!.textContent
    const toggle = () => userEvent.keyboard('{Control>}k{/Control}')
    const opener = document.querySelector<HTMLElement>('#opener')!
    opener.focus()
    await toggle()
    await expect.poll(() => input() !== null && document.activeElement === input()).toBe(true)
    const surface = content()

    await userEvent.click(document.querySelector('dialog button')!)
    await expect.poll(pages).toBe('sub')
    await userEvent.fill(input()!, 'ban')
    await expect
      .poll(() => document.querySelectorAll('[role="option"]:not([hidden])').length)
      .toBe(1)

    await toggle()
    await expect.poll(() => content()?.hasAttribute('data-ending-style')).toBe(true)
    await expect.poll(() => content()!.getAnimations().length).toBeGreaterThan(0)
    if (controlled) setOpen(true)
    else handle.open()
    flush()
    expect(content()!.dataset.state).toBe('open')

    // The same surface proves the reopen landed before the exit finished.
    expect(content()).toBe(surface)
    expect(input()!.value).toBe('')
    expect(pages()).toBe('')
    expect(document.querySelectorAll('[role="option"]:not([hidden])')).toHaveLength(2)
    await expect.poll(() => document.activeElement === input()).toBe(true)
    await expect
      .poll(() => input()!.getAttribute('aria-activedescendant'))
      .toBe(document.querySelector('[role="option"][data-value="apple"]')!.id)

    // Closing after the reopen still returns focus to the original opener.
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('dialog'), { timeout: 5000 }).toBeNull()
    expect(document.activeElement).toBe(opener)
  }
)

test('the open shortcut reopens a palette that is still exiting', async () => {
  const style = document.createElement('style')
  // Far longer than the test, so every press after closing lands mid-exit.
  style.textContent = `.exiting { transition: opacity 60s linear }
    .exiting[data-state='closed'] { opacity: 0 }`
  document.head.append(style)
  onTestFinished(() => style.remove())
  const s = await setup({ class: 'exiting' })
  const content = document.querySelector('.exiting')!
  const toggle = () => userEvent.keyboard('{Control>}k{/Control}')

  await toggle()
  await expect.poll(() => content.getAttribute('data-state')).toBe('closed')
  await toggle()
  await expect.poll(() => content.getAttribute('data-state')).toBe('open')
  expect(content.isConnected).toBe(true)
  await expect.poll(() => document.activeElement === s.input()).toBe(true)
  expect(document.querySelector('dialog')!.matches(':modal')).toBe(true)
  await toggle()
  await expect.poll(() => content.getAttribute('data-state')).toBe('closed')
  expect(s.change.mock.calls).toEqual([[false], [true], [false]])
})
