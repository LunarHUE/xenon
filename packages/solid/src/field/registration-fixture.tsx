import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
import { Field } from './index'

export { hydrate, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface Controls {
  setPart(next: { id: string } | undefined): void
}

/** Every Field part takes its ID from an unkeyed Show condition. */
export function Page(props: { controls?: Controls }): JSX.Element {
  const [part, setPart] = createSignal<{ id: string } | undefined>({ id: 'a' })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setPart = (next) => void setPart(next)
  return (
    <Field id="base" invalid>
      <Show when={part()}>
        <Field.Label id={`label-${part()!.id}`}>Name</Field.Label>
      </Show>
      <Field.Control as="div" data-control />
      <Show when={part()}>
        <Field.Description id={`description-${part()!.id}`}>Shown publicly</Field.Description>
      </Show>
      <Field.Description id="static">Required</Field.Description>
      <Show when={part()}>
        <Field.Error id={`error-${part()!.id}`}>Missing</Field.Error>
      </Show>
    </Field>
  )
}
