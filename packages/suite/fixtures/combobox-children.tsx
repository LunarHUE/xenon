import { For } from 'solid-js'
import { Combobox } from '@xenon-ui/solid/combobox'

const colors = [
  { value: 'red', label: 'Red' },
  { value: 'green', label: 'Green' },
  { value: 'blue', label: 'Blue' },
]

/** Open comboboxes whose Content and Viewport receive explicit children. */
export function ComboboxChildrenFixture() {
  return (
    <main>
      <Combobox items={colors} defaultOpen>
        <Combobox.Input aria-label="Content color" />
        <Combobox.Positioner>
          <Combobox.Content aria-label="Content colors">
            <Combobox.Item value="red">Red</Combobox.Item>
            <Combobox.Item value="green">Green</Combobox.Item>
            <Combobox.Item value="blue">Blue</Combobox.Item>
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
      <Combobox items={colors} defaultOpen>
        <Combobox.Input aria-label="Viewport color" />
        <Combobox.Positioner side="right">
          <Combobox.Content aria-label="Viewport colors">
            <Combobox.Viewport>
              <For each={colors}>
                {(color) => <Combobox.Item value={color.value}>{color.label}</Combobox.Item>}
              </For>
            </Combobox.Viewport>
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    </main>
  )
}
