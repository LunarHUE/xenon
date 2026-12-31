import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
import { Command } from './index'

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
    <Command id="palette">
      <Command.Input aria-label="Search" />
      <Command.List>
        <Command.Item value="alpha">alpha</Command.Item>
        <Show when={item()}>
          <Command.Item value={item()!.id} keywords={[item()!.id]}>
            {item()!.id}
          </Command.Item>
        </Show>
        <Command.Item value="gamma">gamma</Command.Item>
      </Command.List>
    </Command>
  )
}
