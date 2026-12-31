import { cleanup, render, waitFor } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { For, Show, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ContextMenu } from '../context-menu'
import { Menubar } from '../menubar'
import { Menu } from './index'
import { focused, press, settle, texts, walk, walked } from './ordered-collection-fixture'

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 100, 30),
  ] as unknown as DOMRectList)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const initial = ['Sage', 'Sable', 'Thyme']
const reversed = ['Thyme', 'Sable', 'Sage']

interface Options {
  items: string[]
  forceMount?: boolean
  portal?: boolean
}
type Edge = 'first' | 'last'
const opener = () => document.querySelector<HTMLElement>('#opener')!
const popup = () => document.querySelector<HTMLElement>('[role="menu"]')

async function openWithArrow(edge: Edge) {
  opener().focus()
  flush()
  press(edge === 'first' ? 'ArrowDown' : 'ArrowUp')
  await settle()
}

const families: Record<
  string,
  { View(props: Options): JSX.Element; open(edge: Edge): Promise<void> }
> = {
  Menu: {
    open: openWithArrow,
    View(props) {
      const Popup = () => (
        <Menu.Positioner>
          <Menu.Content>
            <For each={props.items}>{(item) => <Menu.Item data-item>{item}</Menu.Item>}</For>
          </Menu.Content>
        </Menu.Positioner>
      )
      return (
        <Menu forceMount={props.forceMount}>
          <Menu.Trigger id="opener">Open</Menu.Trigger>
          <Show when={props.portal} fallback={<Popup />}>
            <Menu.Portal>
              <Popup />
            </Menu.Portal>
          </Show>
        </Menu>
      )
    },
  },
  ContextMenu: {
    // The surface takes focus first, and an arrow then enters the list at either end.
    async open(edge) {
      opener().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
      flush()
      await waitFor(() => {
        flush()
        expect(popup()).toHaveFocus()
      })
      press(edge === 'first' ? 'ArrowDown' : 'ArrowUp')
      await settle()
    },
    View(props) {
      const Popup = () => (
        <ContextMenu.Positioner>
          <ContextMenu.Content aria-label="Actions">
            <For each={props.items}>
              {(item) => <ContextMenu.Item data-item>{item}</ContextMenu.Item>}
            </For>
          </ContextMenu.Content>
        </ContextMenu.Positioner>
      )
      return (
        <ContextMenu forceMount={props.forceMount}>
          <ContextMenu.Trigger id="opener">Open</ContextMenu.Trigger>
          <Show when={props.portal} fallback={<Popup />}>
            <ContextMenu.Portal>
              <Popup />
            </ContextMenu.Portal>
          </Show>
        </ContextMenu>
      )
    },
  },
  Menubar: {
    open: openWithArrow,
    View(props) {
      const Popup = () => (
        <Menubar.Positioner>
          <Menubar.Content>
            <For each={props.items}>{(item) => <Menubar.Item data-item>{item}</Menubar.Item>}</For>
          </Menubar.Content>
        </Menubar.Positioner>
      )
      return (
        <Menubar aria-label="Main">
          <Menubar.Menu value="only" forceMount={props.forceMount}>
            <Menubar.Trigger id="opener">Open</Menubar.Trigger>
            <Show when={props.portal} fallback={<Popup />}>
              <Menubar.Portal>
                <Popup />
              </Menubar.Portal>
            </Show>
          </Menubar.Menu>
        </Menubar>
      )
    },
  },
}

describe.each(Object.entries(families))('%s items', (_name, { View, open }) => {
  function mount(options: Omit<Options, 'items'> = {}) {
    const [items, setItems] = createSignal(initial)
    render(() => <View items={items()} {...options} />)
    flush()
    return async (next: string[]) => {
      setItems(next)
      await settle()
    }
  }
  async function close() {
    opener().click()
    await waitFor(() => {
      flush()
      expect(document.querySelector('[role="menu"][data-state="open"]')).toBeNull()
    })
    await settle()
  }
  const expectFocus = (label: string) =>
    waitFor(() => {
      flush()
      expect(focused()).toBe(label)
    })

  describe.each([
    ['inline', false],
    ['portaled', true],
  ])('%s', (_host, portal) => {
    test.each(['first', 'last'] as const)(
      'a reorder after closing sets the %s opening focus',
      async (edge) => {
        const reorder = mount({ portal })
        await open('first')
        await expectFocus('Sage')
        await close()
        await reorder(reversed)
        await open(edge)
        expect(texts('[data-item]')).toEqual(reversed)
        await expectFocus(edge === 'first' ? 'Thyme' : 'Sage')
      }
    )

    test('a reorder after closing sets keyboard order', async () => {
      const reorder = mount({ portal })
      await open('first')
      await expectFocus('Sage')
      await close()
      await reorder(reversed)
      await open('first')
      expect(texts('[data-item]')).toEqual(reversed)
      expect(walk('[data-item]', 'ArrowDown', 'ArrowUp', 's')).toEqual(walked(reversed, 's'))
    })

    test.each(['first', 'last'] as const)(
      'a forceMount reorder before opening sets the %s opening focus',
      async (edge) => {
        const reorder = mount({ portal, forceMount: true })
        await settle()
        await reorder(reversed)
        await open(edge)
        expect(texts('[data-item]')).toEqual(reversed)
        await expectFocus(edge === 'first' ? 'Thyme' : 'Sage')
      }
    )

    test('a forceMount reorder before opening sets keyboard order', async () => {
      const reorder = mount({ portal, forceMount: true })
      await settle()
      await reorder(reversed)
      await open('first')
      expect(texts('[data-item]')).toEqual(reversed)
      expect(walk('[data-item]', 'ArrowDown', 'ArrowUp', 's')).toEqual(walked(reversed, 's'))
    })

    test('a reorder while open sets keyboard order', async () => {
      const reorder = mount({ portal })
      await open('first')
      await expectFocus('Sage')
      await reorder(reversed)
      expect(texts('[data-item]')).toEqual(reversed)
      // Moving a focused host can blur it, which is separate from navigation order.
      document.querySelector<HTMLElement>('[data-item]')!.focus()
      flush()
      expect(walk('[data-item]', 'ArrowDown', 'ArrowUp', 's')).toEqual(walked(reversed, 's'))
    })
  })

  test.each(
    [
      ['Sable', 'Sage', 'Thyme'],
      ['Mint', 'Sage', 'Sable', 'Thyme'],
    ].map((order) => ({ order }))
  )('the first arrow starts at the opening item after a move to $order', async ({ order }) => {
    const reorder = mount()
    await open('first')
    await expectFocus('Sage')
    const origin = document.activeElement
    await reorder(order)
    expect(document.activeElement).toBe(origin)
    press('ArrowDown')
    expect(focused()).toBe(order[order.indexOf('Sage') + 1])
  })

  test('an arrow follows moved siblings before the observer microtask', async () => {
    const reorder = mount()
    await open('first')
    await expectFocus('Sage')
    press('ArrowDown')
    const origin = document.activeElement as HTMLElement
    const settled = reorder(reversed)
    flush()
    expect(texts('[data-item]')).toEqual(reversed)
    // Native moves may blur the host. Send the key to the same mounted item.
    origin.focus()
    expect(focused()).toBe('Sable')
    press('ArrowDown')
    expect(focused()).toBe('Sage')
    await settled
  })

  test('moving siblings around the focused item keeps focus and continues from its new place', async () => {
    const reorder = mount()
    await open('first')
    await expectFocus('Sage')
    press('ArrowDown')
    const item = document.activeElement
    expect(item).toHaveTextContent('Sable')
    await reorder(reversed)
    expect(document.activeElement).toBe(item)
    expect(item).toHaveAttribute('tabindex', '0')
    press('ArrowDown')
    expect(focused()).toBe('Sage')
  })

  test.each([
    ['removes', ['Thyme', 'Sage']],
    ['inserts', ['Thyme', 'Sorrel', 'Sable', 'Sage']],
    ['replaces', ['Thyme', 'Sorrel', 'Sage']],
  ])('an update that reorders and %s items sets keyboard order', async (_change, next) => {
    const reorder = mount()
    await open('first')
    await expectFocus('Sage')
    await close()
    await reorder(next)
    await open('first')
    expect(texts('[data-item]')).toEqual(next)
    expect(walk('[data-item]', 'ArrowDown', 'ArrowUp', 's')).toEqual(walked(next, 's'))
  })

  test('successive reorders use the latest order', async () => {
    const reorder = mount({ forceMount: true })
    await settle()
    await reorder(reversed)
    await reorder(['Sable', 'Thyme', 'Sage'])
    await open('first')
    await expectFocus('Sable')
    expect(walk('[data-item]', 'ArrowDown', 'ArrowUp', 's')).toEqual(
      walked(['Sable', 'Thyme', 'Sage'], 's')
    )
  })
})

describe('nested menu items', () => {
  const byText = (text: string) =>
    [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (item) => item.textContent === text
    )!

  test('moving keyed groups moves the items inside them', async () => {
    const [groups, setGroups] = createSignal(['North', 'South'])
    render(() => (
      <Menu forceMount>
        <Menu.Trigger id="opener">Open</Menu.Trigger>
        <Menu.Positioner>
          <Menu.Content>
            <For each={groups()}>
              {(group) => (
                <Menu.Group>
                  <Menu.Item data-item>{group} one</Menu.Item>
                  <Menu.Item data-item>{group} two</Menu.Item>
                </Menu.Group>
              )}
            </For>
          </Menu.Content>
        </Menu.Positioner>
      </Menu>
    ))
    await settle()
    setGroups(['South', 'North'])
    await settle()
    await openWithArrow('first')
    const order = ['South one', 'South two', 'North one', 'North two']
    expect(texts('[data-item]')).toEqual(order)
    expect(walk('[data-item]', 'ArrowDown', 'ArrowUp', 'n')).toEqual(walked(order, 'n'))
  })

  describe.each([
    ['inline', false],
    ['portaled', true],
  ])('%s submenu', (_host, portal) => {
    function mount() {
      const [parents, setParents] = createSignal(['Copy', 'Export', 'Print'])
      const [children, setChildren] = createSignal(initial)
      const Submenu = () => (
        <Menu.Positioner>
          <Menu.Content aria-label="Formats">
            <For each={children()}>{(item) => <Menu.Item data-child>{item}</Menu.Item>}</For>
          </Menu.Content>
        </Menu.Positioner>
      )
      render(() => (
        <Menu>
          <Menu.Trigger id="opener">Open</Menu.Trigger>
          <Menu.Positioner>
            <Menu.Content>
              <For each={parents()}>
                {(item) =>
                  item === 'Export' ? (
                    <Menu.Sub>
                      <Menu.SubTrigger data-parent>{item}</Menu.SubTrigger>
                      <Show when={portal} fallback={<Submenu />}>
                        <Menu.Portal>
                          <Submenu />
                        </Menu.Portal>
                      </Show>
                    </Menu.Sub>
                  ) : (
                    <Menu.Item data-parent>{item}</Menu.Item>
                  )
                }
              </For>
            </Menu.Content>
          </Menu.Positioner>
        </Menu>
      ))
      flush()
      return { setParents, setChildren }
    }
    async function openSubmenu() {
      await openWithArrow('first')
      await waitFor(() => expect(focused()).toBe('Copy'))
      byText('Export').focus()
      flush()
      press('ArrowRight')
      await waitFor(() => {
        flush()
        expect(focused()).toBe('Sage')
      })
    }

    test('an open submenu follows its own reorder', async () => {
      const { setChildren } = mount()
      await openSubmenu()
      setChildren(reversed)
      await settle()
      expect(texts('[data-child]')).toEqual(reversed)
      byText('Thyme').focus()
      flush()
      expect(walk('[data-child]', 'ArrowDown', 'ArrowUp', 's')).toEqual(walked(reversed, 's'))
    })

    test('reordering the parent keeps focus in the open submenu and moves its trigger', async () => {
      const { setParents } = mount()
      await openSubmenu()
      const child = document.activeElement
      setParents(['Print', 'Export', 'Copy'])
      await settle()
      expect(texts('[data-parent]')).toEqual(['Print', 'Export', 'Copy'])
      expect(document.activeElement).toBe(child)
      press('ArrowDown')
      expect(focused()).toBe('Sable')
      press('ArrowLeft')
      await settle()
      expect(byText('Export')).toHaveFocus()
      press('ArrowDown')
      expect(focused()).toBe('Copy')
      press('Home')
      expect(focused()).toBe('Print')
    })
  })
})
