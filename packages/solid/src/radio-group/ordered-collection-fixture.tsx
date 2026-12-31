import type { JSX } from '@solidjs/web'
import { For, createSignal } from 'solid-js'
import { RadioGroup } from './index'

export { generateHydrationScript, hydrate, render, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface PageProps {
  initial: readonly string[]
  host: 'input' | 'button' | 'div'
  value?: string
  disabled?: readonly string[]
  readonly?: boolean
  onValueChange?: (value: unknown) => void
  /** Receives the list setter once, while the page is created. */
  expose?: (setValues: (next: readonly string[]) => void) => void
}

/** A radio group with keyed items, next to an unrelated focus target. */
export function Page(props: PageProps): JSX.Element {
  const [values, setValues] = createSignal(props.initial)
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  props.expose?.((next) => void setValues(next))
  return (
    <main>
      <button>Outside</button>
      <RadioGroup
        aria-label="Plan"
        name="plan"
        defaultValue={props.value}
        readonly={props.readonly}
        onValueChange={(value) => props.onValueChange?.(value)}
      >
        <For each={values()}>
          {(value) => (
            <RadioGroup.Item
              as={props.host as 'input'}
              value={value}
              disabled={props.disabled?.includes(value)}
              data-item={value}
            />
          )}
        </For>
      </RadioGroup>
    </main>
  )
}
