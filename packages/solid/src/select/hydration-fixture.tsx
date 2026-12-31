import { generateHydrationScript, hydrate, renderToString } from '@solidjs/web'
import { flush } from 'solid-js'
import { Combobox } from '../combobox'
import { Select } from './index'

export { flush, generateHydrationScript, hydrate, renderToString }

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear' },
]

/** One closed Select, rendered by the server bundle and hydrated by the client bundle. */
export function ClosedSelect() {
  return (
    <Select items={fruits} defaultValue="pear">
      <Select.Trigger aria-label="Fruit">
        <Select.Value />
      </Select.Trigger>
    </Select>
  )
}

/** Open popups whose options carry author IDs, one of them generated. */
export const openPopups = {
  select: () => (
    <Select items={fruits} defaultValue="pear" defaultOpen>
      <Select.Trigger aria-label="Fruit" />
      <Select.Positioner>
        <Select.Content>
          <Select.Item value="apple" />
          <Select.Item value="pear" id="row-pear" />
        </Select.Content>
      </Select.Positioner>
    </Select>
  ),
  combobox: () => (
    <Combobox items={fruits} defaultOpen>
      <Combobox.Input aria-label="Fruit" />
      <Combobox.Positioner>
        <Combobox.Content>
          <Combobox.Item value="apple">Apple</Combobox.Item>
          <Combobox.Item value="pear" id="row-pear">
            Pear
          </Combobox.Item>
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox>
  ),
}

/** The selected option is active on the server, but no part renders it. */
export function UnrenderedActive() {
  return (
    <Select items={fruits} defaultValue="pear" defaultOpen>
      <Select.Trigger aria-label="Fruit" />
      <Select.Positioner>
        <Select.Content>
          <Select.Item value="apple" />
        </Select.Content>
      </Select.Positioner>
    </Select>
  )
}
