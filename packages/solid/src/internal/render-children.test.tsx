import { cleanup, render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { createMemo, flush, Loading } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { AlertDialog } from '../alert-dialog'
import { Calendar } from '../calendar'
import { Combobox } from '../combobox'
import { ContextMenu } from '../context-menu'
import { Dialog } from '../dialog'
import { Drawer } from '../drawer'
import { HoverCard } from '../hover-card'
import { Menu } from '../menu'
import { Pagination } from '../pagination'
import { Popover } from '../popover'
import { RangeCalendar } from '../range-calendar'
import { TagsInput } from '../tags-input'
import { Tooltip } from '../tooltip'

afterEach(cleanup)

type Children = JSX.Element | ((state: object) => JSX.Element)
type Root = (props: { children: Children }) => JSX.Element

const options = [{ value: 'aus', label: 'Austin' }]
/** Every part whose children may be content or a callback, plus the roots that wrap one. */
const roots: [string, Root][] = [
  ['AlertDialog', (props) => <AlertDialog>{props.children}</AlertDialog>],
  ['Calendar', (props) => <Calendar>{props.children}</Calendar>],
  [
    'Combobox.Content',
    (props) => (
      <Combobox items={options} defaultOpen>
        <Combobox.Input aria-label="City" />
        <Combobox.Positioner>
          <Combobox.Content>{props.children}</Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    ),
  ],
  [
    'Combobox.Viewport',
    (props) => (
      <Combobox items={options} defaultOpen>
        <Combobox.Input aria-label="City" />
        <Combobox.Positioner>
          <Combobox.Content>
            <Combobox.Viewport>{props.children}</Combobox.Viewport>
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    ),
  ],
  ['ContextMenu', (props) => <ContextMenu>{props.children}</ContextMenu>],
  ['Dialog', (props) => <Dialog>{props.children}</Dialog>],
  ['Drawer', (props) => <Drawer>{props.children}</Drawer>],
  ['HoverCard', (props) => <HoverCard>{props.children}</HoverCard>],
  ['Menu', (props) => <Menu>{props.children}</Menu>],
  ['Pagination', (props) => <Pagination count={3}>{props.children}</Pagination>],
  ['Popover', (props) => <Popover>{props.children}</Popover>],
  ['RangeCalendar', (props) => <RangeCalendar>{props.children}</RangeCalendar>],
  ['TagsInput', (props) => <TagsInput>{props.children}</TagsInput>],
  ['Tooltip', (props) => <Tooltip>{props.children}</Tooltip>],
]

/** Shows text that arrives after 10 ms and reports each request for it. */
function Late(props: { fetch: () => void }) {
  const text = createMemo(async () => {
    props.fetch()
    await new Promise((resolve) => setTimeout(resolve, 10))
    return 'loaded'
  })
  return <p>{text()}</p>
}

/** An app component whose only output is a boundary, as a data-fetching section often is. */
function LateSection(props: { fetch: () => void }) {
  return (
    <Loading fallback={<p>loading</p>}>
      <Late fetch={props.fetch} />
    </Loading>
  )
}

/** The content replaces the fallback, and several request delays later nothing asked again. */
async function expectSettled(view: ReturnType<typeof render>, fetch: ReturnType<typeof vi.fn>) {
  await vi.waitFor(() => expect(view.container).toHaveTextContent('loaded'), { timeout: 5_000 })
  expect(view.container).not.toHaveTextContent('loading')
  await new Promise((resolve) => setTimeout(resolve, 100))
  flush()
  expect(view.container).toHaveTextContent('loaded')
  expect(fetch).toHaveBeenCalledOnce()
}

test.each(roots)('%s replaces the fallback of a direct Loading child', async (_, Root) => {
  const fetch = vi.fn()
  const view = render(() => (
    <Root>
      <Loading fallback={<p>loading</p>}>
        <Late fetch={fetch} />
      </Loading>
    </Root>
  ))
  flush()
  expect(view.container).toHaveTextContent('loading')
  await expectSettled(view, fetch)
})

test.each(roots)('%s settles a child component that returns Loading', async (_, Root) => {
  const fetch = vi.fn()
  const view = render(() => (
    <Root>
      <LateSection fetch={fetch} />
    </Root>
  ))
  await expectSettled(view, fetch)
})

test.each(roots)('%s passes its state to a children callback', (_, Root) => {
  const callback = vi.fn((state: object) => <p>{typeof state}</p>)
  const view = render(() => <Root>{(state) => callback(state)}</Root>)
  flush()
  expect(callback).toHaveBeenCalledOnce()
  expect(view.container).toHaveTextContent('object')
})
