import type { JSX } from '@solidjs/web'
import {
  For,
  Loading,
  Show,
  createContext,
  createMemo,
  createSignal,
  createUniqueId,
  useContext,
} from 'solid-js'

import { createOrderObserver } from './order-observer'
import { createOrderedRegistry } from './ordered-registry'
import type { OrderedRegistry } from './ordered-registry'
import { createRegistration } from './registration'

export { generateHydrationScript, hydrate, renderToStream, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface Item {
  value: string
  el: HTMLElement | undefined
}
export interface Controls {
  registry: OrderedRegistry<Item>
  setValues: (next: string[]) => void
  setExtra: (next: boolean) => void
  /** Values the parent rendered from, in order. */
  history: string[]
}

const Context = createContext<OrderedRegistry<Item>>()

function Row(props: { value: string }): JSX.Element {
  const registry = useContext(Context)
  let el: HTMLElement | undefined
  createRegistration(
    () => props.value,
    (first) => {
      const registration = registry.register({ value: first, el })
      return {
        update: (value) => registration.update({ value, el }),
        dispose: registration.dispose,
      }
    }
  )
  // Created after the registration, so a missing slot on either side changes this key.
  const key = createUniqueId()
  return (
    <p data-row={props.value} data-key={key} ref={(node) => (el = node)}>
      {props.value}
    </p>
  )
}

/** A keyed list, an optional leading row and, when given, a row that streams in late. */
export function Page(props: {
  controls: Partial<Controls>
  pending?: Promise<string>
}): JSX.Element {
  const registry = createOrderedRegistry<Item>((item) => item.el)
  const [root, setRoot] = createSignal<HTMLElement | undefined>(undefined, { ownedWrite: true })
  createOrderObserver(root, registry.refresh)
  const [values, setValues] = createSignal(['a', 'b', 'c'])
  const [extra, setExtra] = createSignal(false)
  const history: string[] = []
  const text = createMemo(() => {
    const next = registry
      .entries()
      .map((item) => item.value)
      .join('')
    history.push(next)
    return next
  })
  // eslint-disable-next-line solid/reactivity -- The controls belong to the test.
  Object.assign(props.controls, { registry, setValues, setExtra, history })
  // Created after the registry and observer, for the same reason as the key in Row.
  const key = createUniqueId()
  // eslint-disable-next-line solid/reactivity -- Each render passes one fixed promise.
  const pending = props.pending
  const late = createMemo(async () => (pending ? await pending : ''))
  return (
    <Context value={registry}>
      <main ref={setRoot} data-values={text()} data-key={key}>
        <Show when={extra()}>
          <Row value="x" />
        </Show>
        {pending ? (
          <Loading fallback="Loading">
            <Row value={late()} />
          </Loading>
        ) : undefined}
        <For each={values()}>{(value) => <Row value={value} />}</For>
      </main>
    </Context>
  )
}
