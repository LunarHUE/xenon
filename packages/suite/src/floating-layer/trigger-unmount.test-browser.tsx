/**
 * A shared overlay closes when the row that opened it leaves the list, and no
 * surviving row inherits its open state, geometry or focus.
 */
import { ContextMenu } from '@xenon-ui/solid/context-menu'
import { Menu } from '@xenon-ui/solid/menu'
import { Popover } from '@xenon-ui/solid/popover'
import { ScrollArea } from '@xenon-ui/solid/scroll-area'
import { VirtualList } from '@xenon-ui/solid/virtual-list'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { For, Show, createSignal, flush } from 'solid-js'
import { describe, expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

type Row = (props: { id: number }) => JSX.Element
interface Family {
  role: 'menu' | 'dialog'
  /** Opens from row 2 with real input. */
  open(row: HTMLElement): Promise<void>
  view(rows: (row: Row) => JSX.Element, root: RootProps): JSX.Element
}
interface RootProps {
  readonly open: boolean | undefined
  onOpenChange(open: boolean): void
}

const click = (row: HTMLElement) => userEvent.click(row)
const contextMenu = (rows: (row: Row) => JSX.Element, root: RootProps) => (
  <ContextMenu open={root.open} onOpenChange={root.onOpenChange}>
    {rows((props) => (
      <ContextMenu.Trigger data-row={props.id} style={{ height: '30px' }}>
        Row {props.id}
      </ContextMenu.Trigger>
    ))}
    <ContextMenu.Portal>
      <ContextMenu.Positioner>
        <ContextMenu.Content aria-label="Row actions">
          <ContextMenu.Item>Copy</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Positioner>
    </ContextMenu.Portal>
  </ContextMenu>
)
const families: Record<string, Family> = {
  'ContextMenu by right click': {
    role: 'menu',
    open: (row) => userEvent.click(row, { button: 'right' }),
    view: contextMenu,
  },
  'ContextMenu by Shift+F10': {
    role: 'menu',
    async open(row) {
      row.focus({ preventScroll: true })
      await userEvent.keyboard('{Shift>}{F10}{/Shift}')
    },
    view: contextMenu,
  },
  Menu: {
    role: 'menu',
    open: click,
    view: (rows, root) => (
      <Menu open={root.open} onOpenChange={root.onOpenChange}>
        {rows((props) => (
          <Menu.Trigger
            data-row={props.id}
            payload={props.id}
            style={{ height: '30px', display: 'block' }}
          >
            Row {props.id}
          </Menu.Trigger>
        ))}
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Content aria-label="Row actions">
              <Menu.Item>Copy</Menu.Item>
            </Menu.Content>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu>
    ),
  },
  Popover: {
    role: 'dialog',
    open: click,
    view: (rows, root) => (
      <Popover open={root.open} onOpenChange={root.onOpenChange}>
        {rows((props) => (
          <Popover.Trigger
            data-row={props.id}
            payload={props.id}
            style={{ height: '30px', display: 'block' }}
          >
            Row {props.id}
          </Popover.Trigger>
        ))}
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Content aria-label="Row details">
              <button>Edit</button>
            </Popover.Content>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover>
    ),
  },
}

type List = 'plain' | 'ScrollArea' | 'VirtualList'

/** Opens the family from row 2 of a list, with uncontrolled or refusing owners. */
async function mount(family: Family, list: List, refuse = false) {
  const errors: string[] = []
  const report = (event: ErrorEvent) => {
    event.preventDefault()
    errors.push(event.message)
  }
  window.addEventListener('error', report)
  const host = document.createElement('div')
  document.body.append(host)
  const [ids, setIds] = createSignal([0, 1, 2, 3, 4, 5])
  const [open, setOpen] = createSignal(false)
  const changes: boolean[] = []
  const rows = (RowView: Row) => {
    const each = () => <For each={ids()}>{(id) => <RowView id={id} />}</For>
    if (list === 'plain') return each()
    if (list === 'ScrollArea')
      return (
        <ScrollArea style={{ height: '120px', width: '300px' }}>
          <ScrollArea.Viewport style={{ height: '100%' }}>
            <ScrollArea.Content>{each()}</ScrollArea.Content>
          </ScrollArea.Viewport>
        </ScrollArea>
      )
    return (
      <VirtualList
        data-testid="scroller"
        count={500}
        size={30}
        overscan={1}
        aria-label="Rows"
        style={{ height: '180px', width: '300px' }}
      >
        <VirtualList.Viewport>
          {(item) => (
            <VirtualList.Item item={item}>
              <RowView id={item.index} />
            </VirtualList.Item>
          )}
        </VirtualList.Viewport>
      </VirtualList>
    )
  }
  const dispose = render(
    () =>
      family.view(rows, {
        get open() {
          return refuse ? open() : undefined
        },
        onOpenChange(next) {
          changes.push(next)
          if (next || !refuse) setOpen(next)
        },
      }),
    host
  )
  onTestFinished(() => {
    dispose()
    flush()
    host.remove()
    window.removeEventListener('error', report)
  })
  flush()
  const row = (id: number) => host.querySelector<HTMLElement>(`[data-row="${id}"]`)
  const popup = () => document.querySelector<HTMLElement>(`[role="${family.role}"]`)
  await expect.poll(() => row(2)).not.toBeNull()
  await family.open(row(2)!)
  await expect.poll(() => popup() && getComputedStyle(popup()!).visibility === 'visible').toBe(true)
  await expect.poll(() => popup()!.contains(document.activeElement)).toBe(true)
  expect(changes).toEqual([true])
  return {
    row,
    popup,
    changes,
    errors,
    setIds,
    /** Rows that claim the overlay. Every Popover.Trigger shares data-state, so read its ARIA state. */
    marked: () =>
      host.querySelectorAll(
        family.role === 'dialog'
          ? '[data-row][aria-expanded=true]'
          : '[data-row]:is([data-state=open], [aria-expanded=true])'
      ),
    async remove() {
      if (list === 'VirtualList') {
        const scroller = host.querySelector<HTMLElement>('[data-testid="scroller"]')!
        scroller.scrollTop = 3000
        await expect.poll(() => row(2)).toBeNull()
        await expect.poll(() => row(100)).not.toBeNull()
      } else setIds((all) => all.filter((id) => id !== 2))
      flush()
    },
  }
}

describe.each(Object.keys(families))('a shared %s', (name) => {
  const family = families[name]!

  test.each<List>(['plain', 'ScrollArea', 'VirtualList'])(
    'closes when its active row leaves a %s list context-menu.roles.3 context-menu.roles.5',
    async (list) => {
      const m = await mount(family, list)
      await m.remove()
      expect(m.marked()).toHaveLength(0)
      await expect.poll(m.popup).toBeNull()
      expect(m.changes).toEqual([true, false])
      expect(m.marked()).toHaveLength(0)
      // Focus must not land on a row the user never touched.
      expect(document.activeElement?.closest('[data-row]') ?? null).toBeNull()
      expect(m.errors).toEqual([])

      // The next row opens and anchors normally, and closes on removal again.
      const id = list === 'VirtualList' ? 102 : 3
      await family.open(m.row(id)!)
      await expect
        .poll(() => m.popup() && getComputedStyle(m.popup()!).visibility === 'visible')
        .toBe(true)
      expect([...m.marked()]).toEqual([m.row(id)])
      await userEvent.keyboard('{Escape}')
      await expect.poll(m.popup).toBeNull()
      expect(m.row(id)).toHaveFocus()
    }
  )

  test('closes when every row is removed', async () => {
    const m = await mount(family, 'plain')
    m.setIds([])
    flush()
    await expect.poll(m.popup).toBeNull()
    expect(m.changes).toEqual([true, false])
    expect(m.errors).toEqual([])
  })

  test('stays open when an inactive row is removed', async () => {
    const m = await mount(family, 'plain')
    m.setIds((all) => all.filter((id) => id !== 0))
    flush()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(m.popup()).not.toBeNull()
    expect([...m.marked()]).toEqual([m.row(2)])
    expect(m.changes).toEqual([true])
  })

  test('marks no other row when the owner refuses to close', async () => {
    const m = await mount(family, 'plain', true)
    await m.remove()
    await expect.poll(() => m.changes).toEqual([true, false])
    expect(m.popup()).not.toBeNull()
    expect(m.marked()).toHaveLength(0)
  })
})

test('a popover with its own Anchor outlives its trigger and returns focus to the remounted one popover.focus.16', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const [open, setOpen] = createSignal(false)
  const dispose = render(
    () => (
      <Popover open={open()} onOpenChange={setOpen}>
        <Popover.Anchor>Name</Popover.Anchor>
        <Show when={!open()}>
          <Popover.Trigger>Rename</Popover.Trigger>
        </Show>
        <Popover.Positioner>
          <Popover.Content aria-label="Rename">
            <input aria-label="New name" />
          </Popover.Content>
        </Popover.Positioner>
      </Popover>
    ),
    host
  )
  onTestFinished(() => {
    dispose()
    flush()
    host.remove()
  })
  flush()
  await userEvent.click(host.querySelector('button')!)
  await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('New name')
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(open()).toBe(true)
  await userEvent.keyboard('{Escape}')
  await expect.poll(() => host.querySelector('[role="dialog"]')).toBeNull()
  expect(host.querySelector('button')).toHaveFocus()
})
