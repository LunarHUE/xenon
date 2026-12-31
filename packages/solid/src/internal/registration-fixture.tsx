import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import {
  Loading,
  Show,
  createContext,
  createMemo,
  createSignal,
  createUniqueId,
  useContext,
} from 'solid-js'
import { createRegistration, type Registration } from './registration'

export { generateHydrationScript, hydrate, renderToStream, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

interface Snapshot {
  value: string
  id: string | undefined
}
interface Rows {
  register(snapshot: Snapshot): Registration<Snapshot>
}
const RowsContext = createContext<Rows>()

/** What the parent holds, including during SSR, where no signal may be written. */
export interface Log {
  events: string[]
  snapshots: () => Snapshot[]
}

function Root(props: { log: Log; children: JSX.Element }): JSX.Element {
  const rendered: { snapshot: Snapshot }[] = []
  const [rows, setRows] = createSignal<{ snapshot: Snapshot }[]>([], { ownedWrite: true })
  // eslint-disable-next-line solid/reactivity -- The log belongs to the test.
  const log = props.log
  // eslint-disable-next-line solid/reactivity -- Tests read this after rendering.
  log.snapshots = () => (isServer ? rendered : rows()).map((row) => row.snapshot)
  const publish = () => {
    if (!isServer) setRows([...rendered])
  }
  const register = (snapshot: Snapshot): Registration<Snapshot> => {
    const row = { snapshot }
    log.events.push(`register ${snapshot.value}`)
    rendered.push(row)
    publish()
    return {
      update(next) {
        log.events.push(`update ${next.value}`)
        row.snapshot = next
        publish()
      },
      dispose() {
        log.events.push(`dispose ${row.snapshot.value}`)
        rendered.splice(rendered.indexOf(row), 1)
        publish()
      },
    }
  }
  const values = createMemo(() =>
    rows()
      .map((row) => row.snapshot.value)
      .join()
  )
  return (
    <RowsContext value={{ register }}>
      <main data-values={values()}>{props.children}</main>
    </RowsContext>
  )
}

function Row(props: { value: string; id?: string }): JSX.Element {
  const rows = useContext(RowsContext)
  createRegistration(
    () => ({ value: props.value, id: props.id }),
    (snapshot) => rows.register(snapshot)
  )
  // Created after the registration, so a missing slot on either side changes this key.
  const generated = createUniqueId()
  return (
    <p data-row data-key={generated} id={props.id}>
      {props.value}
    </p>
  )
}

export interface Controls {
  setUser(next: { id: string } | undefined): void
}

/** A plain row beside one whose props read an unkeyed Show condition. */
export function Page(props: { log: Log; controls?: Controls }): JSX.Element {
  const [user, setUser] = createSignal<{ id: string } | undefined>({ id: 'ada' })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setUser = (next) => void setUser(next)
  return (
    <Root log={props.log}>
      <Row value="first" />
      <Show when={user()}>
        <Row value={user()!.id} id={`row-${user()!.id}`} />
      </Show>
      <Row value="last" />
    </Root>
  )
}

/** A row whose value is still pending when the server first creates it. */
export function PendingPage(props: { log: Log; value: Promise<string> }): JSX.Element {
  const value = createMemo(async () => await props.value)
  return (
    <Root log={props.log}>
      <Loading fallback="Loading">
        <Row value={value()} />
      </Loading>
    </Root>
  )
}
