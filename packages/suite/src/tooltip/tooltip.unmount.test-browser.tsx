/**
 * Removing an open tooltip or its active trigger closes it and tears down without
 * errors, including when onOpenChange writes an ordinary signal. Focus returned by
 * an overlay that shares the trigger opens the tooltip without errors too.
 */
import { Dialog } from '@xenon-ui/solid/dialog'
import { Popover } from '@xenon-ui/solid/popover'
import { Tooltip } from '@xenon-ui/solid/tooltip'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

type Mode = 'hovered' | 'defaultOpen' | 'controlled'

/** Mounts an open tooltip and records uncaught errors and visibility changes. */
async function mount(mode: Mode) {
  const errors: string[] = []
  const report = (event: ErrorEvent) => {
    event.preventDefault()
    errors.push(event.message)
  }
  window.addEventListener('error', report)
  const container = document.createElement('div')
  document.body.append(container)
  const [tooltip, setTooltip] = createSignal(true)
  const [trigger, setTrigger] = createSignal(true)
  const [open, setOpen] = createSignal(mode === 'controlled')
  const changes: boolean[] = []
  const dispose = render(
    () => (
      <>
        <Show when={tooltip()}>
          <Tooltip
            open={mode === 'controlled' ? open() : undefined}
            defaultOpen={mode === 'defaultOpen'}
            openDelay={0}
            closeDelay={0}
            onOpenChange={(next) => {
              changes.push(next)
              setOpen(next)
            }}
          >
            <Show when={trigger()}>
              <Tooltip.Trigger style={{ margin: '180px 80px' }}>Profile</Tooltip.Trigger>
            </Show>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Content>Details</Tooltip.Content>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip>
        </Show>
        <output>{String(open())}</output>
      </>
    ),
    container
  )
  onTestFinished(() => {
    try {
      dispose()
      flush()
    } finally {
      container.remove()
      window.removeEventListener('error', report)
    }
  })
  flush()
  const view = within(document.body)
  if (mode === 'hovered') await userEvent.hover(view.getByRole('button', { name: 'Profile' }))
  await expect.poll(() => view.queryByRole('tooltip')).not.toBeNull()
  changes.length = 0
  return { ...view, container, errors, changes, dispose, setTooltip, setTrigger }
}

describe.each<Mode>(['hovered', 'defaultOpen', 'controlled'])('a %s tooltip', (mode) => {
  test('closes when its active trigger unmounts tooltip.state.10', async () => {
    const m = await mount(mode)
    m.setTrigger(false)
    flush()
    await expect.poll(() => m.queryByRole('tooltip')).toBeNull()
    expect(m.queryByRole('button')).toBeNull()
    expect(m.changes).toEqual([false])
    expect(m.container.querySelector('output')).toHaveTextContent('false')
    expect(m.errors).toEqual([])
  })

  test('closes when the tooltip unmounts', async () => {
    const m = await mount(mode)
    m.setTooltip(false)
    flush()
    await expect.poll(() => m.queryByRole('tooltip')).toBeNull()
    expect(m.queryByRole('button')).toBeNull()
    expect(m.changes).toEqual([false])
    expect(m.container.querySelector('output')).toHaveTextContent('false')
    expect(m.errors).toEqual([])
  })

  test('leaves no DOM behind when the app is disposed', async () => {
    const m = await mount(mode)
    m.dispose()
    flush()
    expect(m.container).toBeEmptyDOMElement()
    expect(m.queryByRole('tooltip')).toBeNull()
    expect(m.changes).toEqual([false])
    expect(m.errors).toEqual([])
  })
})

const triggers: Record<string, (tip: () => JSX.Element, controlled: boolean) => JSX.Element> = {
  Popover: (tip, controlled) => (
    <Hint controlled={controlled}>
      <Popover>
        <Tooltip.Trigger as={Popover.Trigger}>Open</Tooltip.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Content aria-label="Panel">
              <button>Inside</button>
            </Popover.Content>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover>
      {tip()}
    </Hint>
  ),
  Dialog: (tip, controlled) => (
    <Dialog>
      <Hint controlled={controlled}>
        <Tooltip.Trigger as={Dialog.Trigger}>Open</Tooltip.Trigger>
        {tip()}
      </Hint>
      <Dialog.Portal>
        <Dialog.Viewport>
          <Dialog.Content aria-label="Panel">
            <button>Inside</button>
          </Dialog.Content>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog>
  ),
}
/** A tooltip root whose controlled form writes an ordinary signal. */
function Hint(props: { controlled: boolean; children: JSX.Element }) {
  const [open, setOpen] = createSignal(false)
  return (
    <Tooltip
      open={props.controlled ? open() : undefined}
      onOpenChange={(next) => void setOpen(next)}
    >
      {props.children}
    </Tooltip>
  )
}

describe.each([
  ['controlled', true],
  ['uncontrolled', false],
])('%s tooltip on a shared trigger', (_, controlled) => {
  for (const [name, view] of Object.entries(triggers))
    test(`reopens when Escape returns focus from a ${name} tooltip.focus.11`, async () => {
      const errors: string[] = []
      const report = (event: ErrorEvent) => {
        event.preventDefault()
        errors.push(event.message)
      }
      window.addEventListener('error', report)
      const container = document.createElement('div')
      document.body.append(container)
      const tip = () => (
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Content>Hint</Tooltip.Content>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      )
      const dispose = render(() => view(tip, controlled), container)
      onTestFinished(() => {
        try {
          dispose()
          flush()
        } finally {
          container.remove()
          window.removeEventListener('error', report)
        }
      })
      flush()
      const body = within(document.body)
      const trigger = body.getByRole('button', { name: 'Open' })
      await userEvent.tab()
      expect(trigger).toHaveFocus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => body.queryByRole('button', { name: 'Inside' })).toHaveFocus()
      await expect.poll(() => body.queryByRole('tooltip')).toBeNull()
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => body.queryByRole('dialog')).toBeNull()
      expect(trigger).toHaveFocus()
      await expect.poll(() => body.queryByRole('tooltip')).not.toBeNull()
      expect(trigger).toHaveAttribute('aria-describedby', body.getByRole('tooltip').id)
      expect(errors).toEqual([])
    })
})
