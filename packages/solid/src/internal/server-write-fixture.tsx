import { renderToStream, renderToString } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { AlertDialog } from '../alert-dialog'
import { Combobox } from '../combobox'
import { Command } from '../command'
import { Dialog } from '../dialog'
import { Drawer } from '../drawer'
import { HoverCard } from '../hover-card'
import { Listbox } from '../listbox'
import { Menu } from '../menu'
import { Menubar } from '../menubar'
import { Popover } from '../popover'
import { Select } from '../select'
import { Tooltip } from '../tooltip'

const items = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear' },
]
const rows = Array.from({ length: 100 }, (_, index) => ({
  value: `row-${index}`,
  label: `Row ${index}`,
}))

function SelectPopup(): JSX.Element {
  return (
    <Select.Positioner>
      <Select.Content id="options">
        <Select.Item value="apple" />
        <Select.Item value="pear" id="pear" />
        <Select.Arrow />
      </Select.Content>
    </Select.Positioner>
  )
}

function ComboboxPopup(): JSX.Element {
  return (
    <Combobox.Positioner>
      <Combobox.Content id="options">
        <Combobox.Item value="apple" />
        <Combobox.Item value="pear" id="pear" />
        <Combobox.Arrow />
      </Combobox.Content>
    </Combobox.Positioner>
  )
}

const cases = {
  'select closed': () => (
    <Select items={items} defaultValue="pear">
      <Select.Trigger id="control" aria-label="Fruit">
        <Select.Value />
      </Select.Trigger>
      <SelectPopup />
    </Select>
  ),
  'select open': () => (
    <Select items={items} defaultValue="pear" defaultOpen>
      <Select.Trigger id="control" aria-label="Fruit">
        <Select.Value />
      </Select.Trigger>
      <SelectPopup />
    </Select>
  ),
  'select open without trigger': () => (
    <Select items={items} defaultValue="pear" defaultOpen>
      <SelectPopup />
    </Select>
  ),
  'combobox open': () => (
    <Combobox items={items} defaultValue="pear" defaultOpen>
      <Combobox.Input id="control" aria-label="Fruit" />
      <ComboboxPopup />
    </Combobox>
  ),
  'combobox popup search': () => (
    <Combobox items={items} inputPlacement="popup" defaultValue="pear" defaultOpen>
      <Combobox.Trigger id="control">
        <Combobox.Value />
      </Combobox.Trigger>
      <Combobox.Positioner>
        <Combobox.Content id="popup" aria-label="Choose fruit">
          <Combobox.Input id="search" aria-label="Search fruit" />
          <Combobox.Viewport id="options" aria-label="Fruit options" />
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox>
  ),
  'combobox virtual': () => (
    <Combobox items={rows} defaultValue="row-50" defaultInputValue="" open>
      <Combobox.Input id="control" aria-label="Row" />
      <Combobox.Viewport virtual={{ size: 20 }} />
    </Combobox>
  ),
  'command virtual': () => (
    <Command items={rows} aria-label="Rows" defaultActiveValue="row-50">
      <Command.List virtual={{ size: 20 }} renderItem={(item) => item.value} />
      <Command.Input id="control" />
    </Command>
  ),
  'command loading': () => (
    <Command items={items} aria-label="Fruit">
      <Command.List>
        <Command.Loading />
      </Command.List>
      <Command.Input id="control" />
    </Command>
  ),
  'listbox virtual': () => (
    <Listbox items={rows} virtual={{ size: 20 }} defaultValue="row-0" aria-label="Rows" />
  ),
  'menubar open': () => (
    <Menubar defaultValue="file">
      <Menubar.Menu value="file">
        <Menubar.Trigger id="control">File</Menubar.Trigger>
        <Menubar.Positioner>
          <Menubar.Content id="options">
            <Menubar.Item>New</Menubar.Item>
          </Menubar.Content>
        </Menubar.Positioner>
      </Menubar.Menu>
    </Menubar>
  ),
  'dialog handle': () => {
    const handle = Dialog.createHandle()
    return (
      <>
        <Dialog.Trigger id="control" handle={handle}>
          Open
        </Dialog.Trigger>
        <Dialog handle={handle} />
      </>
    )
  },
  'alert dialog handle': () => <AlertDialog handle={AlertDialog.createHandle()} />,
  'drawer handle': () => <Drawer handle={Drawer.createHandle()} />,
  'popover handle': () => <Popover handle={Popover.createHandle()} />,
  'tooltip handle': () => <Tooltip handle={Tooltip.createHandle()} />,
  'hover card handle': () => <HoverCard handle={HoverCard.createHandle()} />,
  'menu handle': () => <Menu handle={Menu.createHandle()} />,
} satisfies Record<string, () => JSX.Element>

export type Case = keyof typeof cases
export const names = Object.keys(cases) as Case[]

export function renderString(name: Case): string {
  return renderToString(cases[name])
}

export async function renderStream(name: Case): Promise<string> {
  return await renderToStream(cases[name])
}
