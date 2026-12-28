import { Calendar, Combobox, Dialog, Pagination, Popover, TagsInput } from '@xenon-ui/solid'
import { createDate } from '@xenon-ui/solid/date'
import type { JSX } from '@solidjs/web'
import { createMemo, Loading } from 'solid-js'

/** Text that arrives after 20 ms. Each request leaves a performance mark for tests to count. */
function Late(props: { name: string }) {
  const text = createMemo(async () => {
    const name = props.name
    performance.mark(`request:${name}`)
    await new Promise((resolve) => setTimeout(resolve, 20))
    return `${name} loaded`
  })
  return <p>{text()}</p>
}

function Section(props: { name: string }): JSX.Element {
  return (
    <Loading fallback={<p>{props.name} pending</p>}>
      <Late name={props.name} />
    </Loading>
  )
}

/** Loading boundaries passed straight to parts that also accept a children callback. */
export function AsyncChildren() {
  return (
    <div id="async-children">
      <Calendar today={createDate(2026, 10, 12)} aria-label="Async calendar">
        <Loading fallback={<p>calendar pending</p>}>
          <Late name="calendar" />
        </Loading>
      </Calendar>
      <Dialog>
        <Loading fallback={<p>dialog pending</p>}>
          <Late name="dialog" />
        </Loading>
      </Dialog>
      <Pagination count={2} aria-label="Async pages">
        <Loading fallback={<p>pagination pending</p>}>
          <Late name="pagination" />
        </Loading>
      </Pagination>
      <Popover>
        <Loading fallback={<p>popover pending</p>}>
          <Late name="popover" />
        </Loading>
      </Popover>
      <TagsInput aria-label="Async tags">
        <Section name="tags" />
      </TagsInput>
    </div>
  )
}

/** The Combobox parts, open so their children are visible. Only the client build renders these. */
export function AsyncComboboxChildren() {
  return (
    <div id="async-combobox-children">
      <Combobox items={[]} defaultOpen>
        <Combobox.Input aria-label="Async content" />
        <Combobox.Positioner>
          <Combobox.Content>
            <Loading fallback={<p>content pending</p>}>
              <Late name="content" />
            </Loading>
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
      <Combobox items={[]} defaultOpen>
        <Combobox.Input aria-label="Async viewport" />
        <Combobox.Positioner>
          <Combobox.Content>
            <Combobox.Viewport>
              <Section name="viewport" />
            </Combobox.Viewport>
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    </div>
  )
}
