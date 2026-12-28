import { generateHydrationScript, hydrate, renderToString } from '@solidjs/web'
import { Select } from './index'

export { generateHydrationScript, hydrate, renderToString }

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
