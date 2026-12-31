import { createSignal, For, Show } from 'solid-js'
import { Accordion } from './index'

export { generateHydrationScript, hydrate, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface Controls {
  setItem(next: { off: boolean } | undefined): void
}

/** A disabled item whose props read an unkeyed Show condition, between two static siblings. */
export function Page(props: { controls?: Controls }) {
  const [item, setItem] = createSignal<{ off: boolean } | undefined>({ off: true })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setItem = (next) => void setItem(next)
  return (
    <Accordion defaultValue="first">
      <Accordion.Item value="first">
        <Accordion.Trigger>first</Accordion.Trigger>
        <Accordion.Panel>first body</Accordion.Panel>
      </Accordion.Item>
      <Show when={item()}>
        <Accordion.Item value="middle" disabled={item()!.off}>
          <Accordion.Trigger>middle</Accordion.Trigger>
        </Accordion.Item>
      </Show>
      <For each={['last']}>
        {(value) => (
          <Accordion.Item value={value}>
            <Accordion.Trigger>{value}</Accordion.Trigger>
          </Accordion.Item>
        )}
      </For>
    </Accordion>
  )
}
