import { render } from '@solidjs/web'
import { createVirtualizer } from '@xenon-ui/solid/virtual-list'
import { createEffect, createSignal, flush, For } from 'solid-js'
import { expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

/** Keep focus on the table while the requested record is outside the window. */
function setup() {
  const host = document.createElement('div')
  const viewport = document.createElement('div')
  const outside = document.createElement('button')
  viewport.style.cssText = 'height:96px;overflow:auto;overflow-anchor:none'
  host.append(viewport, outside)
  document.body.append(host)
  const [keys, setKeys] = createSignal(Array.from({ length: 1000 }, (_, i) => i + 10))
  let cursor = 10
  const dispose = render(() => {
    const list = createVirtualizer({
      scrollElement: viewport,
      size: 32,
      overscan: 0,
      get count() {
        return keys().length
      },
      getKey: (i) => keys()[i]!,
    })
    const [pending, setPending] = createSignal<number>()
    let table!: HTMLTableElement
    const move = (event: KeyboardEvent) => {
      const index = keys().indexOf(cursor)
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? keys().length - 1
            : event.key === 'ArrowDown'
              ? index + 1
              : event.key === 'ArrowUp'
                ? index - 1
                : undefined
      if (next === undefined) return
      event.preventDefault()
      const key = keys()[next]
      if (key === undefined) return
      cursor = key
      table.focus({ preventScroll: true })
      setPending(key)
      list.scrollToIndex(next)
    }
    createEffect(
      () => {
        const key = pending()
        if (key === undefined) return
        const index = keys().indexOf(key)
        return { key, index, mounted: list.isRendered(index) }
      },
      (request) => {
        if (!request) return
        const { key, index, mounted } = request
        if (index < 0 || document.activeElement !== table) {
          setPending(undefined)
          return
        }
        if (!mounted) return list.scrollToIndex(index)
        const button = table.querySelector<HTMLButtonElement>(`button[data-key="${key}"]`)
        if (button) {
          setPending(undefined)
          button.focus({ preventScroll: true })
        }
      }
    )
    return (
      <table
        ref={(element) => {
          table = element
        }}
        aria-label="Records"
        tabindex={-1}
        onKeyDown={move}
        onBlur={(event) => {
          if (event.target === table) setPending(undefined)
        }}
        style={{ 'border-spacing': '0' }}
      >
        <tbody>
          <tr aria-hidden="true" style={{ height: `${list.items[0]?.start ?? 0}px` }}>
            <td style={{ padding: 0 }} />
          </tr>
          <For each={list.items}>
            {(item) => (
              <tr style={{ height: '32px' }}>
                <td>
                  <button
                    data-key={item.key}
                    onFocus={() => {
                      cursor = Number(item.key)
                    }}
                  >
                    Record {item.key}
                  </button>
                </td>
              </tr>
            )}
          </For>
          <tr
            aria-hidden="true"
            style={{ height: `${list.totalSize() - (list.items.at(-1)?.end ?? 0)}px` }}
          >
            <td style={{ padding: 0 }} />
          </tr>
        </tbody>
      </table>
    )
  }, viewport)
  onTestFinished(() => {
    dispose()
    host.remove()
    flush()
  })
  flush()
  viewport.querySelector('button')!.focus()
  const press = (key: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    )
  return { outside, press, setKeys, viewport }
}

test('keyboard navigation uses logical records beyond the mounted table rows', async () => {
  setup()
  for (const [key, id] of [
    ['End', 1009],
    ['ArrowUp', 1008],
    ['Home', 10],
    ['ArrowDown', 11],
    ['ArrowDown', 12],
    ['ArrowDown', 13],
  ] as const) {
    await userEvent.keyboard(`{${key}}`)
    await expect.poll(() => document.activeElement?.textContent).toBe(`Record ${id}`)
  }
})

test('only the latest request can move focus', () => {
  const { press } = setup()
  press('End')
  press('ArrowUp')
  flush()
  expect(document.activeElement?.textContent).toBe('Record 1008')
})

test('a replacement at the requested index does not receive focus', () => {
  const { press, setKeys, viewport } = setup()
  press('End')
  setKeys((previous) => [...previous.slice(0, -1), 4000])
  flush()
  expect(viewport.querySelector('[data-key="4000"]')).toBeTruthy()
  expect(document.activeElement).toBe(viewport.querySelector('table'))
})

test('leaving before mount cancels the request', () => {
  const { press, outside } = setup()
  press('End')
  outside.focus()
  flush()
  expect(document.activeElement).toBe(outside)
})
