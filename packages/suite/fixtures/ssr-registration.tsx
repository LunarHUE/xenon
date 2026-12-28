import { Combobox, Command, Dialog, Listbox, Menubar } from '@xenon-ui/solid'

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear' },
]
const rows = Array.from({ length: 100 }, (_, index) => ({
  value: `row-${index}`,
  label: `Row ${index}`,
}))
const list = { height: '120px', overflow: 'auto' }

/**
 * Components whose parts register with their root while the server renders them.
 * Select is absent because its trigger does not hydrate yet (#104).
 */
export function SsrRegistrationFixture() {
  const handle = Dialog.createHandle()
  return (
    <main>
      <Combobox items={fruits} defaultValue="pear">
        <Combobox.Input id="combobox-input" aria-label="Search fruit" />
        <Combobox.Positioner>
          <Combobox.Content id="combobox-options">
            <Combobox.Item value="apple">Apple</Combobox.Item>
            <Combobox.Item value="pear">Pear</Combobox.Item>
            <Combobox.Arrow />
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
      <Command items={rows} aria-label="Command palette">
        <Command.Input id="command-input" />
        <Command.List
          virtual={{ size: 20 }}
          renderItem={(item) => item.value}
          aria-label="Commands"
          style={list}
        />
      </Command>
      <Listbox items={rows} virtual={{ size: 20 }} aria-label="Rows" style={list} />
      <Menubar aria-label="Document" defaultValue={null}>
        <Menubar.Menu value="file" forceMount>
          <Menubar.Trigger id="menubar-trigger">File</Menubar.Trigger>
          <Menubar.Positioner>
            <Menubar.Content id="menubar-menu">
              <Menubar.Item>New file</Menubar.Item>
            </Menubar.Content>
          </Menubar.Positioner>
        </Menubar.Menu>
      </Menubar>
      <Dialog handle={handle}>
        <Dialog.Content id="dialog">
          <Dialog.Title>Detached</Dialog.Title>
          <Dialog.Close>Close dialog</Dialog.Close>
        </Dialog.Content>
      </Dialog>
      <Dialog.Trigger id="dialog-trigger" handle={handle}>
        Open dialog
      </Dialog.Trigger>
    </main>
  )
}
