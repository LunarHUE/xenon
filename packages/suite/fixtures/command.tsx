import { Command } from '@xenon-ui/solid/command'

/** A palette with declarative items. The input and Command.Empty render before the items. */
export function CommandFixture() {
  return (
    <main>
      <Command aria-label="Palette">
        <Command.Input aria-label="Search" />
        <Command.List aria-label="Results">
          <Command.Empty>No results</Command.Empty>
          <Command.Group value="fruit">
            <Command.GroupHeading>Fruit</Command.GroupHeading>
            <Command.Item value="apple">Apple</Command.Item>
            <Command.Item value="pear">Pear</Command.Item>
          </Command.Group>
          <Command.Item value="carrot">Carrot</Command.Item>
        </Command.List>
      </Command>
    </main>
  )
}
