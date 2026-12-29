// Returning focus runs app focus handlers synchronously, and those may write
// signals. Solid 2.0.5 and 2.0.6 reject writes made while an onCleanup callback
// runs, so overlays must return focus from an effect's returned cleanup instead.
// Other 2.x versions accept both, so track onCleanup directly.
import { cleanup, render } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Combobox } from '../combobox/combobox'
import { ContextMenu } from '../context-menu'
import { Menu } from '../menu'
import { Menubar } from '../menubar'
import { Popover } from '../popover/popover'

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

beforeEach(() => {
  // jsdom has no layout, so give elements a box or none counts as focusable.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 10, 10),
  ] as unknown as DOMRectList)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** Each surface is removed while open. */
const surfaces: Record<string, { render(): JSX.Element; open?(): void }> = {
  Popover: {
    render: () => (
      <Popover defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Positioner>
          <Popover.Content aria-label="Popover" />
        </Popover.Positioner>
      </Popover>
    ),
  },
  Menu: {
    render: () => (
      <Menu defaultOpen>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Positioner>
          <Menu.Content aria-label="Actions">
            <Menu.Item>Copy</Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Menu>
    ),
  },
  ContextMenu: {
    open: () =>
      document
        .querySelector('[data-region]')!
        .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    render: () => (
      <ContextMenu>
        <ContextMenu.Trigger data-region>Region</ContextMenu.Trigger>
        <ContextMenu.Positioner>
          <ContextMenu.Content aria-label="Actions">
            <ContextMenu.Item>Copy</ContextMenu.Item>
          </ContextMenu.Content>
        </ContextMenu.Positioner>
      </ContextMenu>
    ),
  },
  Menubar: {
    render: () => (
      <Menubar defaultValue="file">
        <Menubar.Menu value="file">
          <Menubar.Trigger>File</Menubar.Trigger>
          <Menubar.Positioner>
            <Menubar.Content>
              <Menubar.Item>New</Menubar.Item>
            </Menubar.Content>
          </Menubar.Positioner>
        </Menubar.Menu>
      </Menubar>
    ),
  },
  'Combobox with a popup input': {
    render: () => (
      <Combobox items={[{ value: 'a', label: 'Apple' }]} inputPlacement="popup" defaultOpen>
        <Combobox.Trigger aria-label="Fruit">Choose</Combobox.Trigger>
        <Combobox.Positioner>
          <Combobox.Content>
            <Combobox.Input aria-label="Search fruit" />
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    ),
  },
}

describe('returning focus from an unmounted overlay', () => {
  for (const [name, surface] of Object.entries(surfaces))
    test(`${name} runs focus handlers outside onCleanup`, async () => {
      const [shown, setShown] = createSignal(true)
      const [focuses, setFocuses] = createSignal(0)
      render(() => (
        <>
          <button id="opener">Opener</button>
          <Show when={shown()}>{surface.render()}</Show>
          <output>{focuses()}</output>
        </>
      ))
      document.querySelector<HTMLElement>('#opener')!.focus()
      flush()
      surface.open?.()
      flush()
      await new Promise((resolve) => setTimeout(resolve, 40))
      flush()

      const during: number[] = []
      const focusin = () => {
        during.push(running.cleanups)
        setFocuses((count) => count + 1)
      }
      ;(document.activeElement as HTMLElement).blur()
      document.addEventListener('focusin', focusin)
      try {
        setShown(false)
        flush()
      } finally {
        document.removeEventListener('focusin', focusin)
      }
      expect(during).toEqual([0])
      expect(document.querySelector('output')).toHaveTextContent('1')
    })
})

/** Shared by the three menu families. The submenu trigger is not the active item. */
const Submenu = () => (
  <Menu.Positioner>
    <Menu.Content aria-label="Actions">
      <Menu.Item>Copy</Menu.Item>
      <Menu.Sub defaultOpen>
        <Menu.SubTrigger>Export</Menu.SubTrigger>
        <Menu.Positioner>
          <Menu.Content aria-label="Formats">
            <Menu.Item>PDF</Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Menu.Sub>
    </Menu.Content>
  </Menu.Positioner>
)
const nested: Record<string, { render(): JSX.Element; open?(): void }> = {
  Menu: {
    render: () => (
      <Menu defaultOpen>
        <Menu.Trigger>Open</Menu.Trigger>
        <Submenu />
      </Menu>
    ),
  },
  ContextMenu: {
    open: surfaces.ContextMenu!.open,
    render: () => (
      <ContextMenu>
        <ContextMenu.Trigger data-region>Region</ContextMenu.Trigger>
        <Submenu />
      </ContextMenu>
    ),
  },
  Menubar: {
    render: () => (
      <Menubar defaultValue="file">
        <Menubar.Menu value="file">
          <Menubar.Trigger>File</Menubar.Trigger>
          <Submenu />
        </Menubar.Menu>
      </Menubar>
    ),
  },
}

// Focusing the submenu trigger writes the parent menu's own active-item signal.
describe('returning focus from an unmounted submenu', () => {
  for (const [name, surface] of Object.entries(nested))
    test(`${name} focuses the submenu trigger outside onCleanup`, async () => {
      const [shown, setShown] = createSignal(true)
      render(() => <Show when={shown()}>{surface.render()}</Show>)
      flush()
      surface.open?.()
      flush()
      await new Promise((resolve) => setTimeout(resolve, 40))
      flush()
      expect(document.activeElement).toHaveTextContent('PDF')

      const during: [string | null, number][] = []
      const focusin = (event: FocusEvent) => {
        during.push([(event.target as HTMLElement).textContent, running.cleanups])
      }
      document.addEventListener('focusin', focusin)
      try {
        setShown(false)
        flush()
      } finally {
        document.removeEventListener('focusin', focusin)
      }
      expect(during[0]).toEqual(['Export', 0])
      expect(document.querySelector('[role="menu"]')).toBeNull()
    })
})
