import { Field, Select } from '@xenon-ui/solid'
import { For, Loading, Show, createMemo, createSignal } from 'solid-js'

const items = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
]

/** Select shapes the hydration spec renders, chosen by the selectSsr query value. */
export type SelectSsrVariant =
  'closed' | 'open' | 'text' | 'trigger-only' | 'no-default' | 'portal' | 'field' | 'async'

function Popup() {
  return (
    <Select.Positioner>
      <Select.Content>
        <For each={items}>
          {(item) => <Select.Item value={item.value}>{item.label}</Select.Item>}
        </For>
      </Select.Content>
    </Select.Positioner>
  )
}

function Example(props: { variant: SelectSsrVariant }) {
  return (
    <Select
      items={items}
      defaultValue={props.variant === 'no-default' ? undefined : 'b'}
      defaultOpen={props.variant === 'open'}
    >
      <Select.Trigger aria-label={props.variant === 'field' ? undefined : 'Pick'}>
        <Show when={props.variant !== 'text'} fallback="Choose">
          <Select.Value placeholder="Nothing" />
        </Show>
      </Select.Trigger>
      <Show when={props.variant !== 'trigger-only'}>
        <Show when={props.variant === 'portal'} fallback={<Popup />}>
          <Select.Portal>
            <Popup />
          </Select.Portal>
        </Show>
      </Show>
    </Select>
  )
}

/** Resolves after the shell, so the Select arrives in a later stream chunk. */
function AsyncExample() {
  const variant = createMemo(async () => {
    await Promise.resolve()
    return 'async' as const
  })
  return <Example variant={variant()} />
}

/** A server-rendered Select beside a control that shows whether the page still reacts. */
export function SelectSsrFixture(props: { variant: SelectSsrVariant }) {
  const [count, setCount] = createSignal(0)
  return (
    <main>
      <button onClick={() => setCount(count() + 1)}>Count {count()}</button>
      <Show
        when={props.variant === 'async'}
        fallback={
          <Show when={props.variant === 'field'} fallback={<Example variant={props.variant} />}>
            <Field>
              <Field.Label>Pick</Field.Label>
              <Example variant={props.variant} />
            </Field>
          </Show>
        }
      >
        <Loading fallback={<p>Loading</p>}>
          <AsyncExample />
        </Loading>
      </Show>
    </main>
  )
}
