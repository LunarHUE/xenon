import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
import { RadioGroup } from './index'

export { hydrate, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface Controls {
  setItem(next: { value: string; disabled: boolean } | undefined): void
}

/** The first item takes its value and disabled flag from an unkeyed Show condition. */
export function Page(props: { controls?: Controls }): JSX.Element {
  const [item, setItem] = createSignal<{ value: string; disabled: boolean } | undefined>({
    value: 'a',
    disabled: false,
  })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setItem = (next) => void setItem(next)
  return (
    <RadioGroup name="plan">
      <Show when={item()}>
        <RadioGroup.Item as="button" value={item()!.value} disabled={item()!.disabled} />
      </Show>
      <RadioGroup.Item as="button" value="last" />
    </RadioGroup>
  )
}
