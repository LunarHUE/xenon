import { Menubar } from '@xenon-ui/solid/menubar'
import { render } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { createSignal, flush } from 'solid-js'
import { describe, expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

/** Outlasts the outside-press and focus-outside timers that follow a switch. */
async function settle() {
  flush()
  await new Promise((resolve) => setTimeout(resolve, 60))
  flush()
}

/** File and View menus whose controlled owner accepts everything `accepts` allows. */
async function mount(accepts: (next: string | null) => boolean) {
  const container = document.createElement('div')
  document.body.append(container)
  const calls: (string | null)[] = []
  const dispose = render(() => {
    const [value, setValue] = createSignal<string | null>(null)
    return (
      <>
        <Menubar
          aria-label="Main"
          value={value()}
          onValueChange={(next) => {
            calls.push(next)
            if (accepts(next)) setValue(next)
          }}
        >
          <Menubar.Menu value="file">
            <Menubar.Trigger>File</Menubar.Trigger>
            <Menubar.Positioner>
              <Menubar.Content>
                <Menubar.Item>New</Menubar.Item>
                <Menubar.Sub>
                  <Menubar.SubTrigger>More</Menubar.SubTrigger>
                  <Menubar.Positioner>
                    <Menubar.Content>
                      <Menubar.Item>Deep</Menubar.Item>
                    </Menubar.Content>
                  </Menubar.Positioner>
                </Menubar.Sub>
              </Menubar.Content>
            </Menubar.Positioner>
          </Menubar.Menu>
          <Menubar.Menu value="view">
            <Menubar.Trigger>View</Menubar.Trigger>
            <Menubar.Positioner>
              <Menubar.Content>
                <Menubar.Item>Zoom</Menubar.Item>
              </Menubar.Content>
            </Menubar.Positioner>
          </Menubar.Menu>
        </Menubar>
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
  // A pointer left on a trigger by an earlier test would not enter it again.
  await userEvent.hover(query.getByText('Outside'))
  return {
    calls,
    query,
    file: query.getByRole('menuitem', { name: 'File' }),
    view: query.getByRole('menuitem', { name: 'View' }),
  }
}

type Fixture = Awaited<ReturnType<typeof mount>>

async function openFile(m: Fixture) {
  m.file.focus()
  await userEvent.keyboard('{ArrowDown}')
  await settle()
  expect(m.query.getByRole('menuitem', { name: 'New' })).toHaveFocus()
  expect(m.calls.splice(0)).toEqual(['file'])
}

const switches: [string, (m: Fixture) => Promise<void>][] = [
  ['hover', (m) => userEvent.hover(m.view)],
  ['ArrowRight', () => userEvent.keyboard('{ArrowRight}')],
  ['click', (m) => userEvent.click(m.view)],
]

describe('controlled menubar switching', () => {
  for (const [name, act] of switches) {
    test(`${name} keeps the open menu when the owner rejects the target`, async () => {
      const m = await mount((next) => next !== 'view')
      await openFile(m)
      await act(m)
      await settle()
      expect(m.calls.length).toBeGreaterThan(0)
      expect(new Set(m.calls)).toEqual(new Set(['view']))
      expect(m.file).toHaveAttribute('aria-expanded', 'true')
      expect(m.view).toHaveAttribute('aria-expanded', 'false')
      expect(m.query.getByRole('menu', { name: 'File' })).toBeVisible()
    })

    test(`${name} reports an accepted target once`, async () => {
      const m = await mount(() => true)
      await openFile(m)
      if (name === 'click') {
        // Hover would switch first, so rest the pointer on View before File opens.
        await userEvent.keyboard('{Escape}')
        await userEvent.hover(m.view)
        await settle()
        m.calls.length = 0
        await openFile(m)
      }
      await act(m)
      await settle()
      expect(m.calls).toEqual(['view'])
      expect(m.file).toHaveAttribute('aria-expanded', 'false')
      expect(m.view).toHaveAttribute('aria-expanded', 'true')
      const zoom = m.query.getByRole('menuitem', { name: 'Zoom' })
      if (name === 'ArrowRight') expect(zoom).toHaveFocus()
      else expect(m.query.getByRole('menu', { name: 'View' })).toHaveFocus()
    })
  }

  test('a rejected click with a submenu open keeps the top-level menu', async () => {
    const m = await mount((next) => next !== 'view')
    await userEvent.hover(m.view)
    await openFile(m)
    await userEvent.keyboard('{ArrowDown}{ArrowRight}')
    await settle()
    expect(m.query.getByRole('menuitem', { name: 'Deep' })).toHaveFocus()
    await userEvent.click(m.view)
    await settle()
    expect(m.calls).toEqual(['view'])
    expect(m.file).toHaveAttribute('aria-expanded', 'true')
  })

  test('Escape after a rejected hover closes the menu and restores its trigger', async () => {
    const m = await mount((next) => next !== 'view')
    await openFile(m)
    await userEvent.hover(m.view)
    await settle()
    await userEvent.keyboard('{Escape}')
    await settle()
    expect(m.calls).toEqual(['view', null])
    expect(m.file).toHaveAttribute('aria-expanded', 'false')
    expect(m.file).toHaveFocus()
  })

  const ignored: [string, (m: Fixture) => Promise<void>][] = [
    ['hover', (m) => userEvent.hover(m.view)],
    ['ArrowRight', () => userEvent.keyboard('{ArrowRight}')],
    ['Tab', () => userEvent.keyboard('{Tab}')],
    ['outside press', (m) => userEvent.click(m.query.getByText('Outside'))],
  ]
  for (const [name, act] of ignored) {
    test(`Escape returns focus to the open menu's trigger after an ignored ${name} menubar.focus.7`, async () => {
      let locked = false
      const m = await mount(() => !locked)
      await openFile(m)
      locked = true
      await act(m)
      await settle()
      expect(m.calls.length).toBeGreaterThan(0)
      expect(m.file).toHaveAttribute('aria-expanded', 'true')
      locked = false
      await userEvent.keyboard('{Escape}')
      await settle()
      expect(m.calls.at(-1)).toBe(null)
      expect(m.file).toHaveAttribute('aria-expanded', 'false')
      expect(m.file).toHaveFocus()
    })
  }
})
