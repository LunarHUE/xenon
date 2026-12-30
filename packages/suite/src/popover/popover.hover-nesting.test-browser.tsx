/**
 * Tooltip and HoverCard reuse the popover's machinery. Rendered inside a Popover,
 * they must leave Popover parts connected to that Popover, in either `as` order.
 */
import { HoverCard } from '@xenon-ui/solid/hover-card'
import { Popover } from '@xenon-ui/solid/popover'
import { Tooltip } from '@xenon-ui/solid/tooltip'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { flush } from 'solid-js'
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
function mount(children: () => JSX.Element) {
  const container = document.createElement('div')
  container.style.padding = '80px'
  document.body.append(container)
  const dispose = render(children, container)
  cleanups.push(() => {
    dispose()
    container.remove()
  })
  flush()
}
/** Move the pointer off every trigger, so hover cannot open a hint above the panel and take its Escape. */
async function parkPointer() {
  const rest = document.createElement('div')
  Object.assign(rest.style, { position: 'fixed', inset: '300px auto auto 300px', padding: '30px' })
  document.body.append(rest)
  await userEvent.hover(rest)
  rest.remove()
}
const get = (id: string) => document.getElementById(id)!
/** Whether the element is mounted and on screen. */
const shown = (id: string) => {
  flush()
  return !!document.getElementById(id)?.checkVisibility({ visibilityProperty: true })
}

const Tip = () => (
  <Tooltip.Portal>
    <Tooltip.Positioner side="top">
      <Tooltip.Content id="tip">Hint</Tooltip.Content>
    </Tooltip.Positioner>
  </Tooltip.Portal>
)
const Card = () => (
  <HoverCard.Portal>
    <HoverCard.Positioner side="top">
      <HoverCard.Content id="tip">
        <HoverCard.Title id="card-title">Preview</HoverCard.Title>
        <HoverCard.Description id="card-description">Details</HoverCard.Description>
      </HoverCard.Content>
    </HoverCard.Positioner>
  </HoverCard.Portal>
)
const Panel = (props: { children?: JSX.Element }) => (
  <Popover.Portal>
    <Popover.Positioner side="bottom">
      <Popover.Content id="panel">
        <Popover.Title id="panel-title">Panel</Popover.Title>
        {props.children}
      </Popover.Content>
    </Popover.Positioner>
  </Popover.Portal>
)

/** `cardState` marks the order where HoverCard.Trigger's own aria-expanded wins on the shared host. */
const triggers: Record<string, { hint: boolean; cardState?: boolean; view: () => JSX.Element }> = {
  'Tooltip.Trigger as Popover.Trigger': {
    hint: true,
    view: () => (
      <Tooltip openDelay={0}>
        <Tooltip.Trigger as={Popover.Trigger} id="open">
          Open
        </Tooltip.Trigger>
        <Tip />
      </Tooltip>
    ),
  },
  'Popover.Trigger as Tooltip.Trigger': {
    hint: true,
    view: () => (
      <Tooltip openDelay={0}>
        <Popover.Trigger as={Tooltip.Trigger} id="open">
          Open
        </Popover.Trigger>
        <Tip />
      </Tooltip>
    ),
  },
  'Popover.Trigger inside Tooltip': {
    hint: false,
    view: () => (
      <Tooltip>
        <Popover.Trigger id="open">Open</Popover.Trigger>
        <Tip />
      </Tooltip>
    ),
  },
  'Popover.Trigger as HoverCard.Trigger': {
    hint: true,
    view: () => (
      <HoverCard openDelay={0}>
        <Popover.Trigger as={HoverCard.Trigger} id="open">
          Open
        </Popover.Trigger>
        <Card />
      </HoverCard>
    ),
  },
  'HoverCard.Trigger as Popover.Trigger': {
    hint: true,
    cardState: true,
    view: () => (
      <HoverCard openDelay={0}>
        <HoverCard.Trigger as={Popover.Trigger} id="open">
          Open
        </HoverCard.Trigger>
        <Card />
      </HoverCard>
    ),
  },
  'Popover.Trigger inside HoverCard': {
    hint: false,
    view: () => (
      <HoverCard>
        <Popover.Trigger id="open">Open</Popover.Trigger>
        <Card />
      </HoverCard>
    ),
  },
}

for (const [name, { hint, cardState, view }] of Object.entries(triggers)) {
  const Page = () => (
    <Popover>
      {view()}
      <Panel />
    </Popover>
  )

  test(`${name} opens the surrounding popover by click popover.state.1`, async () => {
    mount(Page)
    if (hint) {
      await userEvent.hover(get('open'))
      await expect.poll(() => shown('tip')).toBe(true)
      if (!cardState) expect(get('open')).toHaveAttribute('aria-expanded', 'false')
      expect(shown('panel')).toBe(false)
    }
    await userEvent.click(get('open'))
    await expect.poll(() => shown('panel')).toBe(true)
    if (!cardState) {
      expect(get('open')).toHaveAttribute('aria-expanded', 'true')
      expect(get('open')).toHaveAttribute('aria-controls', 'panel')
    }
    expect(get('panel')).toHaveAttribute('aria-labelledby', 'panel-title')
    await userEvent.click(get('open'))
    await expect.poll(() => shown('panel')).toBe(false)
  })

  for (const key of ['Enter', ' ']) {
    test(`${name} opens the surrounding popover with ${key === ' ' ? 'Space' : key} popover.state.1`, async () => {
      await parkPointer()
      mount(Page)
      // Focus opens a hint only when a key was the latest input. Wait for it, so the panel opens last.
      await userEvent.keyboard('{Shift}')
      get('open').focus()
      if (hint) await expect.poll(() => shown('tip')).toBe(true)
      await userEvent.keyboard(key === ' ' ? ' ' : `{${key}}`)
      await expect.poll(() => shown('panel')).toBe(true)
      await expect.poll(() => get('panel').contains(document.activeElement)).toBe(true)
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => shown('panel')).toBe(false)
      await expect.poll(() => document.activeElement).toBe(get('open'))
    })
  }
}

const closers: Record<string, () => JSX.Element> = {
  'Tooltip.Trigger as Popover.Close': () => (
    <Tooltip openDelay={0}>
      <Tooltip.Trigger as={Popover.Close} id="close">
        Close
      </Tooltip.Trigger>
      <Tip />
    </Tooltip>
  ),
  'Popover.Close inside HoverCard.Content': () => (
    <HoverCard openDelay={0}>
      <HoverCard.Trigger id="link" href="#card">
        Link
      </HoverCard.Trigger>
      <HoverCard.Positioner side="right">
        <HoverCard.Content id="tip" aria-label="Preview">
          <Popover.Close id="close">Close</Popover.Close>
        </HoverCard.Content>
      </HoverCard.Positioner>
    </HoverCard>
  ),
}
for (const [name, view] of Object.entries(closers)) {
  test(`${name} closes the surrounding popover popover.state.1`, async () => {
    mount(() => (
      <Popover defaultOpen>
        <Popover.Trigger id="open">Open</Popover.Trigger>
        <Panel>{view()}</Panel>
      </Popover>
    ))
    await expect.poll(() => shown('panel')).toBe(true)
    await userEvent.hover(get(document.getElementById('link') ? 'link' : 'close'))
    await expect.poll(() => shown('tip')).toBe(true)
    await userEvent.click(get('close'))
    await expect.poll(() => shown('panel')).toBe(false)
  })
}

test('a HoverCard inside a popover names itself without renaming the panel popover.state.1', async () => {
  mount(() => (
    <Popover defaultOpen>
      <Popover.Trigger id="open">Open</Popover.Trigger>
      <Panel>
        <HoverCard defaultOpen>
          <HoverCard.Trigger href="#card">Link</HoverCard.Trigger>
          <Card />
        </HoverCard>
      </Panel>
    </Popover>
  ))
  await expect.poll(() => shown('tip')).toBe(true)
  expect(get('tip')).toHaveAttribute('aria-labelledby', 'card-title')
  expect(get('tip')).toHaveAttribute('aria-describedby', 'card-description')
  expect(get('panel')).toHaveAttribute('aria-labelledby', 'panel-title')
  expect(get('panel')).not.toHaveAttribute('aria-describedby')
})
