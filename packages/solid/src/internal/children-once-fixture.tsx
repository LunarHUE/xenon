import {
  generateHydrationScript,
  hydrate,
  render,
  renderToStream,
  renderToString,
} from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { For } from 'solid-js'
import { Calendar } from '../calendar'
import { createDate } from '../date'
import { Editable } from '../editable'
import { RangeCalendar } from '../range-calendar'
import { Toast } from '../toast'

export { generateHydrationScript, hydrate, render, renderToStream, renderToString }

/** How often this bundle has created the probe component. */
export const runs = { probe: 0 }

function Probe(): JSX.Element {
  runs.probe++
  return <b>probe</b>
}

const today = createDate(2024, 2, 15)

function InCalendar(props: { children: JSX.Element }): JSX.Element {
  return (
    <Calendar today={today} locale="en-US">
      {props.children}
    </Calendar>
  )
}

function ProbeRow(): JSX.Element {
  return (
    <tbody>
      <tr>
        <td>
          <Probe />
        </td>
      </tr>
    </tbody>
  )
}

/** Every part that swaps default content for its children. */
const cases = {
  'Calendar.Heading': () => (
    <InCalendar>
      <Calendar.Heading>
        <Probe />
      </Calendar.Heading>
    </InCalendar>
  ),
  'Calendar.Previous': () => (
    <InCalendar>
      <Calendar.Previous>
        <Probe />
      </Calendar.Previous>
    </InCalendar>
  ),
  'Calendar.Next': () => (
    <InCalendar>
      <Calendar.Next>
        <Probe />
      </Calendar.Next>
    </InCalendar>
  ),
  'Calendar.Grid': () => (
    <InCalendar>
      <Calendar.Grid>
        <ProbeRow />
      </Calendar.Grid>
    </InCalendar>
  ),
  'Calendar.ColumnHeader': () => (
    <InCalendar>
      <Calendar.Grid>
        <Calendar.GridHead>
          <Calendar.Row>
            <Calendar.ColumnHeader weekday={0}>
              <Probe />
            </Calendar.ColumnHeader>
          </Calendar.Row>
        </Calendar.GridHead>
      </Calendar.Grid>
    </InCalendar>
  ),
  'Calendar.Day': () => (
    <InCalendar>
      <Calendar.Grid>
        <Calendar.GridBody>
          <Calendar.Row>
            <Calendar.Cell date={today}>
              <Calendar.Day date={today}>
                <Probe />
              </Calendar.Day>
            </Calendar.Cell>
          </Calendar.Row>
        </Calendar.GridBody>
      </Calendar.Grid>
    </InCalendar>
  ),
  'RangeCalendar.Grid': () => (
    <RangeCalendar today={today} locale="en-US">
      <RangeCalendar.Grid>
        <ProbeRow />
      </RangeCalendar.Grid>
    </RangeCalendar>
  ),
  'Editable.Preview': () => (
    <Editable>
      <Editable.Preview>
        <Probe />
      </Editable.Preview>
      <Editable.Input aria-label="Name" />
    </Editable>
  ),
  'Toast.Action': () => {
    const manager = Toast.createManager()
    manager.add({ title: 'Saved', action: { label: 'Undo', onClick() {} } })
    return (
      <Toast.Provider manager={manager} duration={0}>
        <Toast.Viewport>
          <For each={manager.toasts()}>
            {(record) => (
              <Toast.Content toast={record}>
                <Toast.Action>
                  <Probe />
                </Toast.Action>
              </Toast.Content>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    )
  },
} satisfies Record<string, () => JSX.Element>

export type Case = keyof typeof cases
export const names = Object.keys(cases) as Case[]
export const view = (name: Case): JSX.Element => cases[name]()
