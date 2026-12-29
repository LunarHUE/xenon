import { render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { For, Show, createSignal, flush } from 'solid-js'
import { describe, expect, test, vi } from 'vitest'
import { ScrollArea } from './scroll-area'

// Solid 2.0.5+ dev builds reject a signal write from onCleanup unless the signal
// sets ownedWrite. Older versions, including the one installed here, allow it, so
// apply the same rule to the component's signals.
vi.mock('solid-js', async (importOriginal) => {
  const solid = await importOriginal<typeof import('solid-js')>()
  let cleaning = 0
  return {
    ...solid,
    onCleanup: (run: () => void) =>
      solid.onCleanup(() => {
        cleaning++
        try {
          run()
        } finally {
          cleaning--
        }
      }),
    createSignal: (value?: unknown, options?: { ownedWrite?: boolean }) => {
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

const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
}
const removals: Record<string, (flag: () => boolean, child: () => JSX.Element) => JSX.Element> = {
  For: (flag, child) => <For each={flag() ? [0] : []}>{() => child()}</For>,
  Show: (flag, child) => <Show when={flag()}>{child()}</Show>,
}

describe.each(Object.entries(removals))('unmounting with %s', (_, wrap) => {
  test('removes the whole scroll area and can mount it again', async () => {
    const [shown, setShown] = createSignal(true)
    const view = render(() => (
      <div data-testid="host">
        {wrap(shown, () => (
          <ScrollArea>
            <ScrollArea.Viewport aria-label="Messages">
              <ScrollArea.Content>Content</ScrollArea.Content>
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar>
              <ScrollArea.Thumb />
            </ScrollArea.Scrollbar>
          </ScrollArea>
        ))}
      </div>
    ))
    await settle()
    setShown(false)
    await settle()
    expect(view.getByTestId('host').childElementCount).toBe(0)
    setShown(true)
    await settle()
    expect(view.getByRole('region')).toHaveTextContent('Content')
  })

  test('removes Content, then Viewport, from a mounted root', async () => {
    const [viewport, setViewport] = createSignal(true)
    const [content, setContent] = createSignal(true)
    const view = render(() => (
      <ScrollArea>
        {wrap(viewport, () => (
          <ScrollArea.Viewport aria-label="Messages">
            {wrap(content, () => (
              <ScrollArea.Content data-testid="content">Content</ScrollArea.Content>
            ))}
          </ScrollArea.Viewport>
        ))}
      </ScrollArea>
    ))
    await settle()
    setContent(false)
    await settle()
    expect(view.queryByTestId('content')).toBeNull()
    setViewport(false)
    await settle()
    expect(view.queryByRole('region')).toBeNull()
  })
})

test('disposing the app empties its container', async () => {
  const view = render(() => (
    <ScrollArea>
      <ScrollArea.Viewport aria-label="Messages">
        <ScrollArea.Content>Content</ScrollArea.Content>
      </ScrollArea.Viewport>
    </ScrollArea>
  ))
  await settle()
  view.unmount()
  expect(view.container).toBeEmptyDOMElement()
})
