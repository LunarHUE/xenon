import { Combobox, Dialog, Menu, Popover, Select } from '@xenon-ui/solid'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { createSignal, flush } from 'solid-js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

const surface = { background: 'white', padding: '12px', 'min-width': '160px' }
const items = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'beta', label: 'Beta' },
]

function mount(children: () => JSX.Element) {
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(children, container)
  onTestFinished(() => {
    dispose()
    flush()
    container.remove()
  })
  flush()
  return within(document.body)
}

/** Flushes Solid and waits for native hosting, positioning and deferred dismissal. */
async function settle() {
  flush()
  await new Promise<void>((resolve) => setTimeout(resolve, 40))
  flush()
}

/** One portaled non-modal overlay whose Beta entry reports a selection. */
interface Family {
  name: string
  role: 'listbox' | 'menu' | 'dialog'
  trigger: 'combobox' | 'button'
  option: 'option' | 'menuitem' | 'button'
  /** Keys that activate Beta, for popups that take focus when they open. */
  keys?: string
  view(onSelect: (value: unknown) => void): JSX.Element
}

const families: Family[] = [
  {
    name: 'Select',
    role: 'listbox',
    trigger: 'combobox',
    option: 'option',
    view: (onSelect) => (
      <Select items={items} onValueChange={onSelect}>
        <Select.Trigger aria-label="Inner">
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Content style={surface}>
              <Select.Item value="alpha" />
              <Select.Item value="beta" />
            </Select.Content>
          </Select.Positioner>
        </Select.Portal>
      </Select>
    ),
  },
  {
    name: 'Combobox',
    role: 'listbox',
    trigger: 'button',
    option: 'option',
    view: (onSelect) => (
      <Combobox items={items} onValueChange={onSelect}>
        <Combobox.Input aria-label="Letter" />
        <Combobox.Trigger aria-label="Inner">v</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Content style={surface}>
              <Combobox.Item value="alpha">Alpha</Combobox.Item>
              <Combobox.Item value="beta">Beta</Combobox.Item>
            </Combobox.Content>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox>
    ),
  },
  {
    name: 'Menu',
    role: 'menu',
    trigger: 'button',
    option: 'menuitem',
    keys: '{End}{Enter}',
    view: (onSelect) => (
      <Menu>
        <Menu.Trigger>Inner</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Content style={surface}>
              <Menu.Item>Alpha</Menu.Item>
              <Menu.Item onSelect={() => onSelect('beta')}>Beta</Menu.Item>
            </Menu.Content>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu>
    ),
  },
  {
    name: 'Popover',
    role: 'dialog',
    trigger: 'button',
    option: 'button',
    keys: '{Enter}',
    view: (onSelect) => (
      <Popover>
        <Popover.Trigger>Inner</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Content aria-label="Nested" style={surface}>
              <button type="button" onClick={() => onSelect('beta')}>
                Beta
              </button>
            </Popover.Content>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover>
    ),
  },
]

function ModalPopover(props: { modal?: boolean; children: JSX.Element }) {
  return (
    <Popover modal={props.modal ?? true}>
      <Popover.Trigger>Outer</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Content aria-label="Outer details" style={surface}>
            {props.children}
          </Popover.Content>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover>
  )
}

for (const family of families) {
  for (const host of ['page', 'modal Dialog'] as const) {
    test(`portaled ${family.name} inside a modal Popover on a ${host} takes pointer and keyboard input`, async () => {
      const onSelect = vi.fn()
      const popover = () => <ModalPopover>{family.view(onSelect)}</ModalPopover>
      const query = mount(() =>
        host === 'page' ? (
          popover()
        ) : (
          <Dialog defaultOpen>
            <Dialog.Portal>
              <Dialog.Content aria-label="Host dialog">{popover()}</Dialog.Content>
            </Dialog.Portal>
          </Dialog>
        )
      )
      await settle()
      await userEvent.click(query.getByRole('button', { name: 'Outer' }))
      await settle()
      const outer = query.getByRole('dialog', { name: 'Outer details' })
      const trigger = within(outer).getByRole(family.trigger, { name: 'Inner' })
      const popupName = family.role === 'dialog' ? { name: 'Nested' } : {}

      await userEvent.click(trigger)
      await settle()
      // Role queries skip aria-hidden subtrees, so this also covers assistive technology.
      const popup = query.getByRole(family.role, popupName)
      expect(popup.closest('[inert]')).toBeNull()
      expect(outer.contains(popup)).toBe(true)
      await page.elementLocator(within(popup).getByRole(family.option, { name: 'Beta' })).click()
      await settle()
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(outer).toHaveAttribute('data-state', 'open')

      if (query.queryByRole(family.role, popupName)) {
        await userEvent.keyboard('{Escape}')
        await settle()
      }
      expect(query.queryByRole(family.role, popupName)).toBeNull()
      expect(outer).toHaveAttribute('data-state', 'open')
      expect(outer.contains(document.activeElement)).toBe(true)
    })
  }
}

for (const family of families) {
  const { keys } = family
  if (!keys) continue
  test(`portaled ${family.name} inside a modal Popover receives focus from the keyboard and returns it on Escape`, async () => {
    const onSelect = vi.fn()
    const query = mount(() => <ModalPopover>{family.view(onSelect)}</ModalPopover>)
    await userEvent.click(query.getByRole('button', { name: 'Outer' }))
    await settle()
    const outer = query.getByRole('dialog', { name: 'Outer details' })
    const trigger = within(outer).getByRole('button', { name: 'Inner' })
    trigger.focus()
    await userEvent.keyboard('{Enter}')
    await settle()
    const popup = query.getByRole(family.role, family.role === 'dialog' ? { name: 'Nested' } : {})
    expect(popup.contains(document.activeElement)).toBe(true)
    await userEvent.keyboard('{Escape}')
    await settle()
    expect(popup.isConnected).toBe(false)
    expect(trigger).toHaveFocus()
    expect(outer).toHaveAttribute('data-state', 'open')

    await userEvent.keyboard('{Enter}')
    await settle()
    await userEvent.keyboard(keys)
    await settle()
    expect(onSelect).toHaveBeenCalledTimes(1)
  })
}

test('portals inside Popover content follow its modality and survive reopening', async () => {
  const [modal, setModal] = createSignal(false)
  const query = mount(() => (
    <ModalPopover modal={modal()}>
      <Popover.Portal>
        <span>Portaled note</span>
      </Popover.Portal>
    </ModalPopover>
  ))
  const outerTrigger = query.getByRole('button', { name: 'Outer' })
  await userEvent.click(outerTrigger)
  await settle()
  expect(query.getByRole('dialog').contains(query.getByText('Portaled note'))).toBe(false)

  setModal(true)
  await settle()
  expect(query.getByRole('dialog').contains(query.getByText('Portaled note'))).toBe(true)

  await userEvent.keyboard('{Escape}')
  await settle()
  expect(query.queryByText('Portaled note')).toBeNull()
  await userEvent.click(outerTrigger)
  await settle()
  expect(query.getByRole('dialog').contains(query.getByText('Portaled note'))).toBe(true)
})
