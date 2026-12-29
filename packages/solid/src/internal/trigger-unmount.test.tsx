// For disposes removed rows inside an owner, where Solid rejects signal writes,
// so onOpenChange must run outside cleanup when an active trigger is removed.
import { cleanup, render } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { ContextMenu } from '../context-menu'
import { Menu } from '../menu'
import { Popover } from '../popover/popover'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

type Props = { ids: number[]; onOpenChange: (open: boolean) => void }
const menuHandle = Menu.createHandle<number>()
const popoverHandle = Popover.createHandle<number>()
const roots: Record<string, (props: Props) => JSX.Element> = {
  ContextMenu: (props) => (
    <ContextMenu onOpenChange={props.onOpenChange}>
      <For each={props.ids}>
        {(id) => <ContextMenu.Trigger data-row={id}>Row {id}</ContextMenu.Trigger>}
      </For>
      <ContextMenu.Positioner>
        <ContextMenu.Content aria-label="Actions" data-popup />
      </ContextMenu.Positioner>
    </ContextMenu>
  ),
  'Menu with detached triggers': (props) => (
    <>
      <For each={props.ids}>
        {(id) => (
          <Menu.Trigger handle={menuHandle} data-row={id}>
            Row {id}
          </Menu.Trigger>
        )}
      </For>
      <Menu handle={menuHandle} onOpenChange={props.onOpenChange}>
        <Menu.Positioner>
          <Menu.Content aria-label="Actions" data-popup />
        </Menu.Positioner>
      </Menu>
    </>
  ),
  'Popover with detached triggers': (props) => (
    <>
      <For each={props.ids}>
        {(id) => (
          <Popover.Trigger handle={popoverHandle} data-row={id}>
            Row {id}
          </Popover.Trigger>
        )}
      </For>
      <Popover handle={popoverHandle} onOpenChange={props.onOpenChange}>
        <Popover.Positioner>
          <Popover.Content aria-label="Details" data-popup />
        </Popover.Positioner>
      </Popover>
    </>
  ),
}

describe('removing the active trigger of an open shared root', () => {
  test.each(Object.keys(roots))('%s closes, reports it once and opens again', (name) => {
    const Root = roots[name]!
    const reported = vi.spyOn(console, 'error')
    const [ids, setIds] = createSignal([0, 1, 2])
    const [open, setOpen] = createSignal(false)
    const changes: boolean[] = []
    const { container } = render(() => (
      <>
        <Root
          ids={ids()}
          onOpenChange={(next) => {
            changes.push(next)
            setOpen(next)
          }}
        />
        <output>{String(open())}</output>
      </>
    ))
    const press = (id: number) => {
      container
        .querySelector(`[data-row="${id}"]`)!
        .dispatchEvent(
          new MouseEvent(name === 'ContextMenu' ? 'contextmenu' : 'click', { bubbles: true })
        )
      flush()
    }
    flush()
    press(1)
    expect(changes).toEqual([true])
    setIds([0, 2])
    flush()
    expect(changes).toEqual([true, false])
    expect(container.querySelector('output')).toHaveTextContent('false')
    expect(container.querySelector('[data-row][aria-expanded="true"]')).toBeNull()
    press(2)
    expect(changes).toEqual([true, false, true])
    // Removing the replacement must close again, not just the first loss.
    setIds([0])
    flush()
    expect(changes).toEqual([true, false, true, false])
    expect(reported).not.toHaveBeenCalled()
  })
})
