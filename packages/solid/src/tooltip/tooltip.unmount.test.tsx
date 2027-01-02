// Removing the active trigger closes the tooltip, which runs the app's onOpenChange.
// Solid 2.0.5+ dev builds reject writes made while an onCleanup callback runs,
// unless the signal sets ownedWrite. The pinned version allows them all, so track
// onCleanup directly and apply the newer rule to signals created here.
import { cleanup, render } from '@solidjs/testing-library'
import { For, Show, createSignal, flush, onCleanup } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { Tooltip } from './index'

const running = vi.hoisted(() => ({ cleanups: 0 }))
vi.mock('solid-js', async (importOriginal) => {
  const solid = await importOriginal<typeof import('solid-js')>()
  return {
    ...solid,
    createSignal: (value: unknown, options?: { ownedWrite?: boolean }) => {
      const [read, write] = solid.createSignal(value, options)
      return [
        read,
        (next: unknown) => {
          if (running.cleanups && !options?.ownedWrite)
            throw new Error('REACTIVE_WRITE_IN_OWNED_SCOPE')
          return write(next)
        },
      ]
    },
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

/** Mounts an open tooltip and records each change with the number of onCleanup callbacks running. */
function mount(controlled: boolean, remove: 'tooltip' | 'trigger', removal = removals.Show!) {
  const [shown, setShown] = createSignal(true)
  const [open, setOpen] = createSignal(true)
  const changes: { next: boolean; cleanups: number }[] = []
  const change = (next: boolean) => {
    changes.push({ next, cleanups: running.cleanups })
    setOpen(next)
  }
  const trigger = () => <Tooltip.Trigger>Ada</Tooltip.Trigger>
  const tooltip = () => (
    <Tooltip open={controlled ? open() : undefined} defaultOpen={!controlled} onOpenChange={change}>
      {remove === 'trigger' ? removal(shown, trigger) : trigger()}
      <Tooltip.Positioner>
        <Tooltip.Content>Hint</Tooltip.Content>
      </Tooltip.Positioner>
    </Tooltip>
  )
  const view = render(() => (
    <>
      {remove === 'tooltip' ? removal(shown, tooltip) : tooltip()}
      <output>{String(open())}</output>
    </>
  ))
  flush()
  expect(view.queryByRole('tooltip', { hidden: true })).not.toBeNull()
  return { ...view, changes, setShown }
}

describe.each([
  ['controlled', true],
  ['uncontrolled', false],
])('open %s tooltip', (_, controlled) => {
  for (const [name, removal] of Object.entries(removals))
    for (const remove of ['tooltip', 'trigger'] as const)
      test(`closes outside onCleanup when ${name} removes its ${remove}`, () => {
        const view = mount(controlled, remove, removal)
        view.setShown(false)
        flush()
        expect(view.changes).toEqual([{ next: false, cleanups: 0 }])
        expect(view.queryByRole('tooltip', { hidden: true })).toBeNull()
        expect(view.container.querySelector('output')).toHaveTextContent('false')
      })

  test('closes outside onCleanup when the app is disposed', () => {
    const view = mount(controlled, 'tooltip')
    view.unmount()
    flush()
    expect(view.changes).toEqual([{ next: false, cleanups: 0 }])
    expect(view.container).toBeEmptyDOMElement()
  })
})

test('closes outside onCleanup when a detached active trigger unmounts', () => {
  const handle = Tooltip.createHandle()
  const [shown, setShown] = createSignal(true)
  const changes: { next: boolean; cleanups: number }[] = []
  const view = render(() => (
    <>
      <Show when={shown()}>
        <Tooltip.Trigger handle={handle}>Ada</Tooltip.Trigger>
      </Show>
      <Tooltip
        handle={handle}
        defaultOpen
        onOpenChange={(next) => changes.push({ next, cleanups: running.cleanups })}
      >
        <Tooltip.Positioner>
          <Tooltip.Content>Hint</Tooltip.Content>
        </Tooltip.Positioner>
      </Tooltip>
    </>
  ))
  flush()
  setShown(false)
  flush()
  expect(changes).toEqual([{ next: false, cleanups: 0 }])
  expect(view.queryByRole('tooltip', { hidden: true })).toBeNull()
})

test('opens when an app returns focus to its trigger from onCleanup', () => {
  const [shown, setShown] = createSignal(true)
  let trigger!: HTMLButtonElement
  function Panel() {
    onCleanup(() => trigger.focus())
    return <div>Panel</div>
  }
  const view = render(() => (
    <>
      <Tooltip>
        <Tooltip.Trigger ref={(node: HTMLButtonElement) => (trigger = node)}>Ada</Tooltip.Trigger>
        <Tooltip.Positioner>
          <Tooltip.Content>Hint</Tooltip.Content>
        </Tooltip.Positioner>
      </Tooltip>
      <Show when={shown()}>
        <Panel />
      </Show>
    </>
  ))
  flush()
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  setShown(false)
  flush()
  expect(trigger).toHaveFocus()
  expect(view.getByRole('tooltip', { hidden: true })).toHaveAttribute('data-instant')
})
