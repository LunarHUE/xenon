import { Loading } from '@solidjs/web'
import { createMemo } from 'solid-js'
import { Listbox } from '@xenon-ui/solid/listbox'

function Plans() {
  return (
    <>
      <Listbox.Item value="free">Free</Listbox.Item>
      <Listbox.Item value="pro" disabled>
        Pro
      </Listbox.Item>
      <Listbox.Item value="team">Team</Listbox.Item>
    </>
  )
}
function SuspendedItem() {
  const value = createMemo(async () => await Promise.resolve('trial'))
  return <Listbox.Item value={value()}>Trial</Listbox.Item>
}

/** Listboxes whose options are declared as children rather than as items data. */
export function ListboxSsrFixture(props: { suspended?: boolean }) {
  return (
    <main>
      <button type="button">Before</button>
      <Listbox aria-label="Plan">
        <Plans />
      </Listbox>
      <Listbox aria-label="Selected plan" defaultValue="team">
        <Plans />
      </Listbox>
      <Listbox aria-label="No plans" />
      {props.suspended && (
        <Listbox aria-label="Streamed plan">
          <Loading fallback={<span>Loading</span>}>
            <SuspendedItem />
          </Loading>
          <Plans />
        </Listbox>
      )}
    </main>
  )
}
