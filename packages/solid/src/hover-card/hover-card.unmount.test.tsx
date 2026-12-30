// Removing the active trigger closes the card, which runs the app's onOpenChange.
// Solid 2.0.5+ dev builds reject signal writes made while an onCleanup callback
// runs. The pinned version allows them, so track onCleanup directly.
import { cleanup, render } from '@solidjs/testing-library'
import { For, Show, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { HoverCard } from './hover-card'

const running = vi.hoisted(() => ({ cleanups: 0 }))
vi.mock('solid-js', async (importOriginal) => {
  const solid = await importOriginal<typeof import('solid-js')>()
  return {
    ...solid,
    onCleanup: (fn: () => void) =>
      solid.onCleanup(() => {
        running.cleanups++
        try {
          fn()
        } finally {
          running.cleanups--
        }
      }),
  }
})

afterEach(cleanup)

const removals: Record<string, (shown: () => boolean, child: () => JSX.Element) => JSX.Element> = {
  For: (shown, child) => <For each={shown() ? [0] : []}>{() => child()}</For>,
  Show: (shown, child) => <Show when={shown()}>{child()}</Show>,
}

/** Mounts an open card and records each change with the number of onCleanup callbacks running. */
function mount(controlled: boolean, remove: 'card' | 'trigger', removal = removals.Show!) {
  const [shown, setShown] = createSignal(true)
  const [open, setOpen] = createSignal(true)
  const changes: { next: boolean; cleanups: number }[] = []
  const change = (next: boolean) => {
    changes.push({ next, cleanups: running.cleanups })
    setOpen(next)
  }
  const trigger = () => <HoverCard.Trigger href="#ada">Ada</HoverCard.Trigger>
  const card = () => (
    <HoverCard
      open={controlled ? open() : undefined}
      defaultOpen={!controlled}
      onOpenChange={change}
    >
      {remove === 'trigger' ? removal(shown, trigger) : trigger()}
      <HoverCard.Positioner>
        <HoverCard.Content aria-label="Person" />
      </HoverCard.Positioner>
    </HoverCard>
  )
  const view = render(() => (
    <>
      {remove === 'card' ? removal(shown, card) : card()}
      <output>{String(open())}</output>
    </>
  ))
  flush()
  expect(view.queryByRole('dialog', { hidden: true })).not.toBeNull()
  return { ...view, changes, setShown }
}

describe.each([
  ['controlled', true],
  ['uncontrolled', false],
])('an open %s card', (_, controlled) => {
  for (const [name, removal] of Object.entries(removals))
    for (const remove of ['card', 'trigger'] as const)
      test(`closes outside onCleanup when ${name} removes its ${remove}`, () => {
        const view = mount(controlled, remove, removal)
        view.setShown(false)
        flush()
        expect(view.changes).toEqual([{ next: false, cleanups: 0 }])
        expect(view.queryByRole('dialog', { hidden: true })).toBeNull()
        expect(view.container.querySelector('output')).toHaveTextContent('false')
      })

  test('closes outside onCleanup when the app is disposed', () => {
    const view = mount(controlled, 'card')
    view.unmount()
    flush()
    expect(view.changes).toEqual([{ next: false, cleanups: 0 }])
    expect(view.container).toBeEmptyDOMElement()
  })
})
