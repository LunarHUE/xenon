import { Pagination } from '@xenon-ui/solid'
import { createSignal } from 'solid-js'

/** Element and callback children that count how often each is constructed. */
export function PaginationFixture() {
  const constructions = { element: 0, callback: 0 }
  function Controls(props: { kind: keyof typeof constructions; last: number }) {
    // eslint-disable-next-line solid/reactivity -- the fixture passes a constant
    constructions[props.kind]++
    return (
      <>
        <Pagination.Previous>Previous</Pagination.Previous>
        <Pagination.Item page={1}>1</Pagination.Item>
        <Pagination.Item page={props.last}>{props.last}</Pagination.Item>
        <Pagination.Next>Next</Pagination.Next>
      </>
    )
  }
  const read = () => `element ${constructions.element}, callback ${constructions.callback}`
  const [report, setReport] = createSignal('')
  return (
    <main>
      <Pagination count={2} aria-label="Element children">
        <Controls kind="element" last={2} />
      </Pagination>
      <Pagination count={2} aria-label="Callback children">
        {(state) => <Controls kind="callback" last={state.count} />}
      </Pagination>
      <p data-testid="server-constructions">{read()}</p>
      <button onClick={() => setReport(read())}>Report client constructions</button>
      <output>{report()}</output>
    </main>
  )
}
