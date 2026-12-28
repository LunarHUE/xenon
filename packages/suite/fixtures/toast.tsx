import { Toast } from '@xenon-ui/solid/toast'
import type { JSX } from '@solidjs/web'
import { For, createSignal } from 'solid-js'

/** Empty request-local manager hydrates before client actions add notifications. */
export function ToastFixture() {
  const manager = Toast.createManager()
  return (
    <Toast.Provider manager={manager} duration={0}>
      <button id="toast-add" onClick={() => manager.success('Saved after hydration')}>
        Save
      </button>
      <Toast.Viewport id="toast-inline" aria-label="Hydrated notifications">
        <For each={manager.toasts()}>
          {(item) => (
            <Toast.Content toast={item}>
              <Toast.Title />
              <Toast.Description />
              <Toast.Close aria-label="Dismiss notification">Close</Toast.Close>
            </Toast.Content>
          )}
        </For>
      </Toast.Viewport>
    </Toast.Provider>
  )
}

/** Component child used to check that a part accepts more than host elements. */
function Label(props: { text: string }) {
  return <em>{props.text}</em>
}

/** One notification that is already open in the server markup, with authored text parts. */
function ServerToast(props: { id: string; children: JSX.Element }) {
  const manager = Toast.createManager()
  manager.add({ title: 'Record title', description: 'Record description' })
  return (
    <Toast.Provider manager={manager} duration={0}>
      <Toast.Viewport aria-label={`${props.id} notifications`}>
        <For each={manager.toasts()}>
          {(item) => (
            <Toast.Content toast={item} id={props.id}>
              {props.children}
            </Toast.Content>
          )}
        </For>
      </Toast.Viewport>
    </Toast.Provider>
  )
}

/** Element, fragment, mixed and component children in server-rendered text parts. */
export function ToastChildrenFixture() {
  const [count, setCount] = createSignal(0)
  return (
    <>
      <button id="toast-counter" onClick={() => setCount((value) => value + 1)}>
        Count {count()}
      </button>
      <ServerToast id="element">
        <Toast.Title>
          <strong>Element title</strong>
        </Toast.Title>
        <Toast.Description>
          <span>Element description</span>
        </Toast.Description>
      </ServerToast>
      <ServerToast id="fragment">
        <Toast.Title>
          <>
            <b>Fragment</b>
            <i> title</i>
          </>
        </Toast.Title>
        <Toast.Description>
          Mixed <strong>description</strong>
        </Toast.Description>
      </ServerToast>
      <ServerToast id="component">
        <Toast.Title>
          <Label text="Component title" />
        </Toast.Title>
        <Toast.Description>
          <Label text="Component description" />
        </Toast.Description>
      </ServerToast>
    </>
  )
}

/** Viewport whose text parts derive their IDs from each record's generated ID. */
function DerivedIds(props: { label: string }) {
  const manager = Toast.useManager()
  const [ids, setIds] = createSignal('')
  return (
    <>
      <button
        onClick={() =>
          setIds(
            manager
              .toasts()
              .map((item) => item.id)
              .join(' ')
          )
        }
      >
        Read {props.label} IDs
      </button>
      <button onClick={() => manager.update(manager.toasts()[0]!.id, { title: 'Updated' })}>
        Update {props.label}
      </button>
      <output aria-label={`${props.label} IDs`}>{ids()}</output>
      <Toast.Viewport aria-label={props.label}>
        <For each={manager.toasts()}>
          {(item) => (
            <Toast.Content toast={item}>
              <Toast.Title id={`${item.id}-title`} />
              <Toast.Description id={`${item.id}-description`} />
              <Toast.Close>Dismiss</Toast.Close>
            </Toast.Content>
          )}
        </For>
      </Toast.Viewport>
    </>
  )
}

/** Adds a notification to the provider-local manager while the tree is being created. */
function AddDuringSetup(props: { children: JSX.Element }) {
  Toast.useManager().add({ title: 'Welcome', description: 'Provider manager' })
  return <>{props.children}</>
}

/** Notifications without author IDs, already open in the server markup. */
export function ToastGeneratedIdsFixture() {
  const manager = Toast.createManager()
  manager.add({ title: 'First', description: 'Earlier notification' })
  manager.add({ title: 'Second', description: 'Latest notification' })
  return (
    <>
      <Toast.Provider manager={manager} duration={0}>
        <DerivedIds label="external" />
      </Toast.Provider>
      <Toast.Provider duration={0}>
        <AddDuringSetup>
          <DerivedIds label="local" />
        </AddDuringSetup>
      </Toast.Provider>
    </>
  )
}
