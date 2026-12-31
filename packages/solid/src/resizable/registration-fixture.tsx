import { createMemo, createSignal, Loading, Show } from 'solid-js'
import { Resizable } from './index'

export { generateHydrationScript, hydrate, renderToStream, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface Controls {
  setPanel(next: { min: number } | undefined): void
}

/** A constrained panel whose props read an unkeyed Show condition. */
export function Page(props: { controls?: Controls }) {
  const [panel, setPanel] = createSignal<{ min: number } | undefined>({ min: 70 })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setPanel = (next) => void setPanel(next)
  return (
    <Resizable panelCount={2}>
      <Resizable.Panel index={0} aria-label="Files" />
      <Resizable.Handle index={0} />
      <Show when={panel()}>
        <Resizable.Panel index={1} minSize={panel()!.min} />
      </Show>
    </Resizable>
  )
}

/** A panel whose constraint is still pending when the server first creates it. */
export function PendingPage(props: { min: Promise<number> }) {
  const min = createMemo(async () => await props.min)
  return (
    <Resizable>
      <Resizable.Panel index={0} aria-label="Files" />
      <Resizable.Handle index={0} />
      <Loading fallback="Loading">
        <Resizable.Panel index={1} minSize={min()}>
          Ready
        </Resizable.Panel>
      </Loading>
    </Resizable>
  )
}

/** The same pending constraint with no boundary around it. */
export function UnboundedPage(props: { min: Promise<number> }) {
  const min = createMemo(async () => await props.min)
  return (
    <Resizable>
      <Resizable.Panel index={0} aria-label="Files" />
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} minSize={min()}>
        Ready
      </Resizable.Panel>
    </Resizable>
  )
}
