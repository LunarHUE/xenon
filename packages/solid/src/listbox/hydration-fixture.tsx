import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
import { Listbox } from './listbox'

export { generateHydrationScript, hydrate, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface Controls {
  setItem(next: { id: string } | undefined): void
}

/** Static items around one whose props read an unkeyed Show condition. */
export function Page(props: { controls?: Controls }): JSX.Element {
  const [item, setItem] = createSignal<{ id: string } | undefined>({ id: 'beta' })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setItem = (next) => void setItem(next)
  return (
    <Listbox id="palette" aria-label="Letters">
      <Listbox.Item value="alpha">alpha</Listbox.Item>
      <Show when={item()}>
        <Listbox.Item value={item()!.id} textValue={item()!.id}>
          {item()!.id}
        </Listbox.Item>
      </Show>
      <Listbox.Item value="gamma">gamma</Listbox.Item>
    </Listbox>
  )
}
