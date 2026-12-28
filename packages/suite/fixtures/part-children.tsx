import { Calendar } from '@xenon-ui/solid/calendar'
import { DateProvider, createDate, serializeDate } from '@xenon-ui/solid/date'
import { Editable } from '@xenon-ui/solid/editable'
import { RangeCalendar } from '@xenon-ui/solid/range-calendar'
import { Toast } from '@xenon-ui/solid/toast'
import { For, createSignal } from 'solid-js'

const today = createDate(2024, 2, 15)
const weekdays = [0, 1, 2, 3, 4, 5, 6]
const weeks = [4, 11, 18].map((start) => weekdays.map((day) => createDate(2024, 2, start + day)))

function Label(props: { text: string }) {
  return <b>{props.text}</b>
}

/** Custom rows whose parts all receive component children. */
function Rows(props: { of: typeof Calendar | typeof RangeCalendar }) {
  // eslint-disable-next-line solid/reactivity -- Each fixture passes one fixed namespace.
  const Parts = props.of as typeof Calendar
  return (
    <>
      <Parts.GridHead>
        <Parts.Row>
          <For each={weekdays}>
            {(weekday) => (
              <Parts.ColumnHeader weekday={weekday}>
                <Label text={`D${weekday}`} />
              </Parts.ColumnHeader>
            )}
          </For>
        </Parts.Row>
      </Parts.GridHead>
      <Parts.GridBody>
        <For each={weeks}>
          {(week) => (
            <Parts.Row>
              <For each={week}>
                {(date) => (
                  <Parts.Cell date={date}>
                    <Parts.Day date={date}>
                      <Label text={serializeDate(date).slice(-2)} />
                    </Parts.Day>
                  </Parts.Cell>
                )}
              </For>
            </Parts.Row>
          )}
        </For>
      </Parts.GridBody>
    </>
  )
}

/** Component children in every part that otherwise renders default content. */
export function PartChildrenFixture() {
  const [selected, setSelected] = createSignal('None')
  const [undone, setUndone] = createSignal(false)
  const manager = Toast.createManager()
  manager.add({ title: 'Saved', action: { label: 'Record label', onClick: () => setUndone(true) } })
  return (
    <DateProvider today={today} locale="en-US" weekStartsOn={0}>
      <Calendar
        id="custom-calendar"
        onValueChange={(value) => setSelected(value ? serializeDate(value) : 'None')}
      >
        <Calendar.Previous>
          <Label text="Earlier" />
        </Calendar.Previous>
        <Calendar.Heading>
          <Label text="Pick a day" />
        </Calendar.Heading>
        <Calendar.Next>
          <Label text="Later" />
        </Calendar.Next>
        <Calendar.Grid>
          <Rows of={Calendar} />
        </Calendar.Grid>
      </Calendar>
      <output id="custom-selected">{selected()}</output>
      <RangeCalendar id="custom-range">
        <RangeCalendar.Grid>
          <Rows of={RangeCalendar} />
        </RangeCalendar.Grid>
      </RangeCalendar>
      <Editable defaultValue="Draft">
        <Editable.Preview id="custom-preview">
          <Label text="Rename" />
        </Editable.Preview>
        <Editable.Input aria-label="Name" />
      </Editable>
      <Toast.Provider manager={manager} duration={0}>
        <Toast.Viewport aria-label="Notices">
          <For each={manager.toasts()}>
            {(item) => (
              <Toast.Content toast={item} id="custom-toast">
                <Toast.Title />
                <Toast.Action>
                  <Label text="Undo" />
                </Toast.Action>
              </Toast.Content>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
      <output id="custom-undone">{undone() ? 'Undone' : 'Kept'}</output>
    </DateProvider>
  )
}
