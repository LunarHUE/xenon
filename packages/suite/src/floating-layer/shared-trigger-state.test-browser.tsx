/**
 * Only the trigger that opened a shared overlay carries its open state, so
 * [data-state=open] styles never highlight the other rows.
 */
import { AlertDialog } from '@xenon-ui/solid/alert-dialog'
import { Dialog } from '@xenon-ui/solid/dialog'
import { Drawer } from '@xenon-ui/solid/drawer'
import { Popover } from '@xenon-ui/solid/popover'
import { VirtualList } from '@xenon-ui/solid/virtual-list'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { For, flush } from 'solid-js'
import { describe, expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

type Row = (props: { id: number }) => JSX.Element
type Rows = (row: Row) => JSX.Element

const popover = Popover.createHandle<number>()
const dialog = Dialog.createHandle<number>()
const alertDialog = AlertDialog.createHandle<number>()
const drawer = Drawer.createHandle<number>()

// Modal families stay non-modal where they can, so another row is clickable while open.
const families: Record<string, { modal?: boolean; view(rows: Rows): JSX.Element }> = {
  'nested Popover': {
    view: (rows) => (
      <Popover>
        {rows((props) => (
          <Popover.Trigger data-row={props.id}>Row {props.id}</Popover.Trigger>
        ))}
        <Popover.Portal>
          <Popover.Positioner side="right">
            <Popover.Content aria-label="Details" data-popup />
          </Popover.Positioner>
        </Popover.Portal>
      </Popover>
    ),
  },
  'detached Popover': {
    view: (rows) => (
      <>
        {rows((props) => (
          <Popover.Trigger handle={popover} data-row={props.id}>
            Row {props.id}
          </Popover.Trigger>
        ))}
        <Popover handle={popover}>
          <Popover.Portal>
            <Popover.Positioner side="right">
              <Popover.Content aria-label="Details" data-popup />
            </Popover.Positioner>
          </Popover.Portal>
        </Popover>
      </>
    ),
  },
  'nested Dialog': {
    view: (rows) => (
      <Dialog modal={false} closeOnOutside={false}>
        {rows((props) => (
          <Dialog.Trigger data-row={props.id}>Row {props.id}</Dialog.Trigger>
        ))}
        <Dialog.Content aria-label="Details" data-popup style={{ top: '300px' }} />
      </Dialog>
    ),
  },
  'detached Dialog': {
    view: (rows) => (
      <>
        {rows((props) => (
          <Dialog.Trigger handle={dialog} data-row={props.id}>
            Row {props.id}
          </Dialog.Trigger>
        ))}
        <Dialog handle={dialog} modal={false} closeOnOutside={false}>
          <Dialog.Content aria-label="Details" data-popup style={{ top: '300px' }} />
        </Dialog>
      </>
    ),
  },
  'detached AlertDialog': {
    modal: true,
    view: (rows) => (
      <>
        {rows((props) => (
          <AlertDialog.Trigger handle={alertDialog} data-row={props.id}>
            Row {props.id}
          </AlertDialog.Trigger>
        ))}
        <AlertDialog handle={alertDialog}>
          <AlertDialog.Content aria-label="Delete" data-popup>
            <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
          </AlertDialog.Content>
        </AlertDialog>
      </>
    ),
  },
  'detached Drawer': {
    modal: true,
    view: (rows) => (
      <>
        {rows((props) => (
          <Drawer.Trigger handle={drawer} data-row={props.id}>
            Row {props.id}
          </Drawer.Trigger>
        ))}
        <Drawer handle={drawer}>
          <Drawer.Content aria-label="Details" data-popup />
        </Drawer>
      </>
    ),
  },
}

const lists: Record<string, Rows> = {
  plain: (RowView) => (
    <For each={[0, 1, 2, 3, 4, 5]}>
      {(id) => (
        <div>
          <RowView id={id} />
        </div>
      )}
    </For>
  ),
  VirtualList: (RowView) => (
    <VirtualList
      count={500}
      size={30}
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
  ),
}

describe.each(Object.keys(families))('a shared %s', (name) => {
  test.each(Object.keys(lists))(
    'marks only its active trigger open in a %s list popover.roles.7 drawer.roles.3',
    async (list) => {
      const family = families[name]!
      const host = document.body.appendChild(document.createElement('div'))
      const dispose = render(() => family.view(lists[list]!), host)
      onTestFinished(() => {
        dispose()
        flush()
        host.remove()
      })
      flush()
      const row = (id: number) => host.querySelector<HTMLElement>(`[data-row="${id}"]`)
      const ids = (selector: string) =>
        [...host.querySelectorAll<HTMLElement>(`[data-row]${selector}`)].map((el) => el.dataset.row)
      const popup = () => document.querySelector('[data-popup]')
      const expectOpen = async (id: number) => {
        await expect.poll(() => ids('[aria-expanded=true]')).toEqual([String(id)])
        expect(ids('[data-state=open]')).toEqual([String(id)])
        expect(ids('[data-state=closed]')).toHaveLength(ids('').length - 1)
      }

      await expect.poll(() => row(4)).not.toBeNull()
      expect(ids('[data-state=open]')).toEqual([])
      await userEvent.click(row(2)!)
      await expectOpen(2)

      if (!family.modal) {
        await userEvent.click(row(4)!)
        await expectOpen(4)
      }
      await expect.poll(popup).not.toBeNull()
      await userEvent.keyboard('{Escape}')
      await expect.poll(popup).toBeNull()
      expect(ids('[data-state=open]')).toEqual([])
      expect(ids('[aria-expanded=true]')).toEqual([])
      await expect.poll(() => document.activeElement).toBe(row(family.modal ? 2 : 4))
    }
  )
})
