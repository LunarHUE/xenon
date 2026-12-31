import type { JSX } from '@solidjs/web'
import { For, createSignal } from 'solid-js'
import { Accordion } from './index'

export { generateHydrationScript, hydrate, render, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface PageProps {
  initial: readonly string[]
  orientation: 'vertical' | 'horizontal'
  disabled?: readonly string[]
  onValueChange?: (value: unknown) => void
  /** Receives the list setter once, while the page is created. */
  expose?: (setValues: (next: readonly string[]) => void) => void
}

/** An accordion with keyed items and b open, next to an unrelated focus target. */
export function Page(props: PageProps): JSX.Element {
  const [values, setValues] = createSignal(props.initial)
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  props.expose?.((next) => void setValues(next))
  return (
    <main>
      <input aria-label="Outside" />
      <Accordion
        defaultValue="b"
        orientation={props.orientation}
        onValueChange={(value) => props.onValueChange?.(value)}
      >
        <For each={values()}>
          {(value) => (
            <Accordion.Item value={value} disabled={props.disabled?.includes(value)}>
              <Accordion.Trigger>{value}</Accordion.Trigger>
              <Accordion.Panel>{`${value} body`}</Accordion.Panel>
            </Accordion.Item>
          )}
        </For>
      </Accordion>
    </main>
  )
}
