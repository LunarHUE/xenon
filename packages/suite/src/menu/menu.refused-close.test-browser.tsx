import { Menu } from '@xenon-ui/solid/menu'
import { render } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { createSignal, flush } from 'solid-js'
import { expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

/** Outlasts the timers behind outside-press and focus-outside requests. */
async function settle() {
  flush()
  await new Promise((resolve) => setTimeout(resolve, 60))
  flush()
}

/** A controlled menu whose owner ignores every request while `locked`. */
async function mount() {
  const container = document.createElement('div')
  document.body.append(container)
  const owner = { locked: false, calls: [] as boolean[] }
  const dispose = render(() => {
    const [open, setOpen] = createSignal(false)
    return (
      <>
        <Menu
          open={open()}
          onOpenChange={(next) => {
            owner.calls.push(next)
            if (!owner.locked) setOpen(next)
          }}
        >
          <Menu.Trigger>File</Menu.Trigger>
          <Menu.Positioner>
            <Menu.Content>
              <Menu.Item>New</Menu.Item>
              <Menu.Item>Save</Menu.Item>
            </Menu.Content>
          </Menu.Positioner>
        </Menu>
        <p style={{ position: 'fixed', right: '0', bottom: '0' }}>Outside</p>
      </>
    )
  }, container)
  onTestFinished(() => {
    dispose()
    container.remove()
    flush()
  })
  flush()
  const query = within(container)
  const trigger = query.getByRole('button', { name: 'File' })
  trigger.focus()
  await userEvent.keyboard('{ArrowDown}')
  await settle()
  expect(query.getByRole('menuitem', { name: 'New' })).toHaveFocus()
  owner.calls.length = 0
  return { owner, query, trigger }
}
type Fixture = Awaited<ReturnType<typeof mount>>

const requests: [string, (m: Fixture) => Promise<void>][] = [
  ['Tab', () => userEvent.keyboard('{Tab}')],
  ['outside press', (m) => userEvent.click(m.query.getByText('Outside'))],
]

for (const [name, act] of requests) {
  test(`Escape returns focus to the trigger after a refused ${name} menu.focus.10`, async () => {
    const m = await mount()
    m.owner.locked = true
    await act(m)
    await settle()
    expect(m.owner.calls.length).toBeGreaterThan(0)
    expect(m.owner.calls).not.toContain(true)
    expect(m.trigger).toHaveAttribute('aria-expanded', 'true')
    m.owner.locked = false
    await userEvent.keyboard('{Escape}')
    await settle()
    expect(m.trigger).toHaveAttribute('aria-expanded', 'false')
    expect(m.trigger).toHaveFocus()
  })
}

test('an accepted outside press after a refused Escape leaves focus alone', async () => {
  const m = await mount()
  m.owner.locked = true
  await userEvent.keyboard('{Escape}')
  await settle()
  expect(m.owner.calls).toEqual([false])
  m.owner.locked = false
  await userEvent.click(m.query.getByText('Outside'))
  await settle()
  expect(m.trigger).toHaveAttribute('aria-expanded', 'false')
  expect(m.trigger).not.toHaveFocus()
})
