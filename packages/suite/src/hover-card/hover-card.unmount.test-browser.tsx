/**
 * Removing an open card or its active trigger closes the card and tears down
 * without errors, including when onOpenChange writes an ordinary signal.
 */
import { HoverCard } from '@xenon-ui/solid/hover-card'
import { render } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

type Mode = 'hovered' | 'defaultOpen' | 'controlled'

/** Mounts an open card and records uncaught errors and visibility changes. */
async function mount(mode: Mode) {
  const errors: string[] = []
  const report = (event: ErrorEvent) => {
    event.preventDefault()
    errors.push(event.message)
  }
  window.addEventListener('error', report)
  const container = document.createElement('div')
  document.body.append(container)
  const [card, setCard] = createSignal(true)
  const [trigger, setTrigger] = createSignal(true)
  const [open, setOpen] = createSignal(mode === 'controlled')
  const changes: boolean[] = []
  const dispose = render(
    () => (
      <>
        <Show when={card()}>
          <HoverCard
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
              <HoverCard.Trigger
                href="#profile"
                style={{ display: 'inline-block', margin: '180px 80px' }}
              >
                Profile
              </HoverCard.Trigger>
            </Show>
            <HoverCard.Portal>
              <HoverCard.Positioner>
                <HoverCard.Content aria-label="Profile details">Details</HoverCard.Content>
              </HoverCard.Positioner>
            </HoverCard.Portal>
          </HoverCard>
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
  if (mode === 'hovered') await userEvent.hover(view.getByRole('link', { name: 'Profile' }))
  await expect.poll(() => view.queryByRole('dialog', { name: 'Profile details' })).not.toBeNull()
  changes.length = 0
  return { ...view, container, errors, changes, dispose, setCard, setTrigger }
}

describe.each<Mode>(['hovered', 'defaultOpen', 'controlled'])('a %s card', (mode) => {
  test('closes when its active trigger unmounts hover-card.state.7', async () => {
    const m = await mount(mode)
    m.setTrigger(false)
    flush()
    await expect.poll(() => m.queryByRole('dialog')).toBeNull()
    expect(m.queryByRole('link')).toBeNull()
    expect(m.changes).toEqual([false])
    expect(m.container.querySelector('output')).toHaveTextContent('false')
    expect(m.errors).toEqual([])
  })

  test('closes when the card unmounts', async () => {
    const m = await mount(mode)
    m.setCard(false)
    flush()
    await expect.poll(() => m.queryByRole('dialog')).toBeNull()
    expect(m.queryByRole('link')).toBeNull()
    expect(m.changes).toEqual([false])
    expect(m.container.querySelector('output')).toHaveTextContent('false')
    expect(m.errors).toEqual([])
  })

  test('leaves no DOM behind when the app is disposed', async () => {
    const m = await mount(mode)
    m.dispose()
    flush()
    expect(m.container).toBeEmptyDOMElement()
    expect(m.queryByRole('dialog')).toBeNull()
    expect(m.changes).toEqual([false])
    expect(m.errors).toEqual([])
  })
})
