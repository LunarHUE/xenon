/**
 * Focus that a modal or menu moves on its own must not open a Tooltip or a
 * HoverCard after a pointer press, and must still open one after a key press.
 * Every case uses native clicks and keys, because the browser derives
 * `:focus-visible` from real input.
 */
import { Dialog } from '@xenon-ui/solid/dialog'
import { Drawer } from '@xenon-ui/solid/drawer'
import { HoverCard } from '@xenon-ui/solid/hover-card'
import { Menu } from '@xenon-ui/solid/menu'
import { Tooltip } from '@xenon-ui/solid/tooltip'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups
    .splice(0)
    .reverse()
    .forEach((dispose) => dispose())
  flush()
})
/** Render into the body, register disposal, and expose scoped queries. */
function mount(children: () => JSX.Element) {
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(children, container)
  cleanups.push(() => {
    dispose()
    container.remove()
  })
  flush()
  return within(document.body)
}
/** Wait well past the zero focus delay, so an unwanted popup has time to appear. */
async function settle(time = 120) {
  flush()
  await new Promise<void>((resolve) => setTimeout(resolve, time))
  flush()
}
/** Keeps each control clear of the others, so the resting pointer never hovers a second trigger. */
const at = (left: string, top: string): JSX.CSSProperties => ({ position: 'fixed', left, top })

/** The opener and the first control inside the modal each own a popup. */
function ModalFixture(props: { kind: 'dialog' | 'drawer'; popup: 'tooltip' | 'hover card' }) {
  const [open, setOpen] = createSignal(false)
  const body = () => (
    <>
      <Popup kind={props.popup} label="First" style={at('300px', '200px')} />
      <button style={at('300px', '320px')} onClick={() => setOpen(false)}>
        Done
      </button>
    </>
  )
  return (
    <>
      <Popup
        kind={props.popup}
        label="Opener"
        style={at('10px', '10px')}
        onClick={() => setOpen(true)}
      />
      {props.kind === 'dialog' ? (
        <Dialog open={open()} onOpenChange={setOpen}>
          <Dialog.Content aria-label="Modal">{body()}</Dialog.Content>
        </Dialog>
      ) : (
        <Drawer open={open()} onOpenChange={setOpen}>
          <Drawer.Content aria-label="Modal">{body()}</Drawer.Content>
        </Drawer>
      )}
    </>
  )
}
/** A button that owns either consumer of the shared hover intent. */
function Popup(props: {
  kind: 'tooltip' | 'hover card'
  label: string
  style?: JSX.CSSProperties
  onClick?: () => void
}) {
  // The long hover delay leaves focus as the only way these popups can appear.
  return (
    <>
      {props.kind === 'tooltip' ? (
        <Tooltip openDelay={60_000} closeDelay={0}>
          <Tooltip.Trigger style={props.style} onClick={() => props.onClick?.()}>
            {props.label}
          </Tooltip.Trigger>
          <Tooltip.Positioner>
            <Tooltip.Content data-popup={props.label}>{props.label} tip</Tooltip.Content>
          </Tooltip.Positioner>
        </Tooltip>
      ) : (
        <HoverCard openDelay={0} closeDelay={0}>
          <HoverCard.Trigger as="button" style={props.style} onClick={() => props.onClick?.()}>
            {props.label}
          </HoverCard.Trigger>
          <HoverCard.Positioner>
            <HoverCard.Content aria-label={`${props.label} card`} data-popup={props.label}>
              {props.label} card
            </HoverCard.Content>
          </HoverCard.Positioner>
        </HoverCard>
      )}
    </>
  )
}
/** Labels of the popups on screen, in document order. */
const popups = () =>
  [...document.querySelectorAll<HTMLElement>('[data-popup]')]
    .filter((element) => element.checkVisibility())
    .map((element) => element.dataset.popup)

for (const kind of ['dialog', 'drawer'] as const) {
  test(`a ${kind} opened and closed by mouse moves focus without opening a tooltip tooltip.focus.12`, async () => {
    const m = mount(() => <ModalFixture kind={kind} popup="tooltip" />)
    const opener = m.getByRole('button', { name: 'Opener' })
    await userEvent.click(opener)
    await settle()
    expect(m.getByRole('button', { name: 'First' })).toHaveFocus()
    expect(popups()).toEqual([])
    await userEvent.click(m.getByRole('button', { name: 'Done' }))
    await settle()
    expect(opener).toHaveFocus()
    expect(popups()).toEqual([])
  })

  test(`a ${kind} opened and closed by keyboard opens the tooltip of the control it focuses tooltip.focus.11`, async () => {
    const m = mount(() => <ModalFixture kind={kind} popup="tooltip" />)
    const opener = m.getByRole('button', { name: 'Opener' })
    await userEvent.tab()
    await settle()
    expect(opener).toHaveFocus()
    expect(popups()).toEqual(['Opener'])
    await userEvent.keyboard('{Enter}')
    await settle()
    expect(m.getByRole('button', { name: 'First' })).toHaveFocus()
    expect(popups()).toEqual(['First'])
    await userEvent.tab()
    await settle()
    expect(m.getByRole('button', { name: 'Done' })).toHaveFocus()
    expect(popups()).toEqual([])
    await userEvent.keyboard('{Enter}')
    await settle()
    expect(opener).toHaveFocus()
    expect(popups()).toEqual(['Opener'])
  })
}

test('a dialog opened and closed by mouse moves focus without opening a hover card hover-card.focus.12', async () => {
  const m = mount(() => <ModalFixture kind="dialog" popup="hover card" />)
  const opener = m.getByRole('button', { name: 'Opener' })
  await userEvent.click(opener)
  await settle()
  const first = m.getByRole('button', { name: 'First' })
  expect(first).toHaveFocus()
  expect(first).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(m.getByRole('button', { name: 'Done' }))
  await settle(500)
  expect(opener).toHaveFocus()
  expect(popups()).toEqual([])
})

test('Tab opens a hover card after the pointer opened its dialog hover-card.focus.4', async () => {
  const m = mount(() => <ModalFixture kind="dialog" popup="hover card" />)
  await userEvent.click(m.getByRole('button', { name: 'Opener' }))
  await settle()
  const first = m.getByRole('button', { name: 'First' })
  await userEvent.tab()
  await settle()
  expect(m.getByRole('button', { name: 'Done' })).toHaveFocus()
  await userEvent.tab({ shift: true })
  await settle()
  expect(first).toHaveFocus()
  expect(first).toHaveAttribute('aria-expanded', 'true')
  expect(popups()).toContain('First')
})

test('a menu closed by a mouse selection restores focus without opening its trigger tooltip tooltip.focus.12', async () => {
  const m = mount(() => (
    <Menu>
      <Tooltip openDelay={60_000} closeDelay={0}>
        <Tooltip.Trigger as={Menu.Trigger} style={at('10px', '10px')}>
          Actions
        </Tooltip.Trigger>
        <Tooltip.Positioner>
          <Tooltip.Content data-popup="Actions">Actions tip</Tooltip.Content>
        </Tooltip.Positioner>
      </Tooltip>
      <Menu.Positioner>
        <Menu.Content>
          <Menu.Item value="rename">Rename</Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
    </Menu>
  ))
  const trigger = m.getByRole('button', { name: 'Actions' })
  await userEvent.click(trigger)
  await settle()
  await userEvent.click(m.getByRole('menuitem', { name: 'Rename' }))
  await settle()
  expect(m.queryByRole('menuitem')).toBeNull()
  expect(trigger).toHaveFocus()
  expect(popups()).toEqual([])
})

test('script focus after a press inside an open hover card keeps it open and switches triggers hover-card.focus.2', async () => {
  const handle = HoverCard.createHandle<string>()
  const m = mount(() => (
    <>
      <HoverCard.Trigger handle={handle} payload="Ada" href="#ada" style={at('10px', '10px')}>
        Ada
      </HoverCard.Trigger>
      <HoverCard.Trigger handle={handle} payload="Grace" href="#grace" style={at('300px', '10px')}>
        Grace
      </HoverCard.Trigger>
      <button style={at('300px', '320px')}>Outside</button>
      <HoverCard handle={handle} openDelay={0} closeDelay={0}>
        {(state) => (
          <HoverCard.Positioner>
            <HoverCard.Content aria-label="Person">
              {state.payload} <button>Inside</button>
            </HoverCard.Content>
          </HoverCard.Positioner>
        )}
      </HoverCard>
    </>
  ))
  await userEvent.tab()
  await settle()
  const card = m.getByRole('dialog', { name: 'Person' })
  expect(card).toHaveTextContent('Ada')
  const inside = m.getByRole('button', { name: 'Inside' })
  await userEvent.click(inside)
  inside.focus()
  m.getByRole('link', { name: 'Grace' }).focus()
  await userEvent.hover(m.getByRole('button', { name: 'Outside' }))
  await settle(500)
  expect(m.getByRole('dialog', { name: 'Person' })).toHaveTextContent('Grace')
})
