// Solid 2.0.5+ dev builds reject signal writes from onCleanup unless the signal
// sets ownedWrite. The workspace pins Solid 2.0.0, which exempts every write made
// during disposal, so this file applies the newer rule to Xenon's own signals.
import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { Avatar } from './index'

vi.mock('solid-js', async (importOriginal) => {
  const solid = await importOriginal<typeof import('solid-js')>()
  let cleaning = 0
  return {
    ...solid,
    onCleanup: (dispose: () => void) =>
      solid.onCleanup(() => {
        cleaning++
        try {
          dispose()
        } finally {
          cleaning--
        }
      }),
    createSignal: (value: unknown, options?: { ownedWrite?: boolean }) => {
      const [read, write] = solid.createSignal(value, options)
      return [
        read,
        (next: unknown) => {
          if (cleaning && !options?.ownedWrite) throw new Error('REACTIVE_WRITE_IN_OWNED_SCOPE')
          return write(next)
        },
      ]
    },
  }
})

afterEach(cleanup)

test('removing Image restores idle through a signal that accepts cleanup writes', () => {
  const [show, setShow] = createSignal(true)
  const { container } = render(() => (
    <Avatar>
      <Show when={show()}>
        <Avatar.Image alt="Ada" src="ada.png" />
      </Show>
      <Avatar.Fallback>Ada</Avatar.Fallback>
    </Avatar>
  ))
  flush()
  expect(container.firstElementChild).toHaveAttribute('data-state', 'loading')
  setShow(false)
  flush()
  expect(container.firstElementChild).toHaveAttribute('data-state', 'idle')
})

test('disposing an Avatar with an Image does not throw', () => {
  const { container, unmount } = render(() => (
    <Avatar>
      <Avatar.Image alt="Ada" src="ada.png" />
      <Avatar.Fallback>Ada</Avatar.Fallback>
    </Avatar>
  ))
  flush()
  expect(unmount).not.toThrow()
  expect(container).toBeEmptyDOMElement()
})
