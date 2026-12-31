import { cleanup, render, waitFor } from '@solidjs/testing-library'
import { For, Show, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { focused, press, settle, texts, walk, walked } from '../menu/ordered-collection-fixture'
import { Menubar } from './index'

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 100, 30),
  ] as unknown as DOMRectList)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const initial = ['Sage', 'Sable', 'Thyme']
const updates: [string, string[]][] = [
  ['reversing', ['Thyme', 'Sable', 'Sage']],
  ['prepending', ['Umber', 'Sage', 'Sable', 'Thyme']],
  ['inserting in the middle', ['Sage', 'Sorrel', 'Sable', 'Thyme']],
  ['reordering and appending', ['Thyme', 'Sage', 'Sable', 'Umber']],
  ['reordering and removing', ['Thyme', 'Sage']],
]

const bar = '[data-trigger]'
const trigger = (label: string) =>
  [...document.querySelectorAll<HTMLElement>(bar)].find((item) => item.textContent === label)!
const tabStops = () => texts(`${bar}[tabindex="0"]`)
const expanded = () => texts(`${bar}[aria-expanded="true"]`)

function mount({ portal = false, loop = true } = {}) {
  const [items, setItems] = createSignal(initial)
  const change = vi.fn()
  render(() => (
    <Menubar aria-label="Main" loop={loop} onValueChange={change}>
      <For each={items()}>
        {(item) => {
          const Popup = () => (
            <Menubar.Positioner>
              <Menubar.Content>
                <Menubar.Item>{item} action</Menubar.Item>
              </Menubar.Content>
            </Menubar.Positioner>
          )
          return (
            <Menubar.Menu value={item}>
              <Menubar.Trigger data-trigger>{item}</Menubar.Trigger>
              <Show when={portal} fallback={<Popup />}>
                <Menubar.Portal>
                  <Popup />
                </Menubar.Portal>
              </Show>
            </Menubar.Menu>
          )
        }}
      </For>
    </Menubar>
  ))
  flush()
  return {
    change,
    async update(next: string[]) {
      setItems(next)
      await settle()
      expect(texts(bar)).toEqual(next)
    },
  }
}
const expectFocus = (label: string) =>
  waitFor(() => {
    flush()
    expect(focused()).toBe(label)
  })
async function open(label: string) {
  trigger(label).focus()
  flush()
  press('ArrowDown')
  await expectFocus(`${label} action`)
}

describe('Menubar triggers', () => {
  test.each(updates)('%s sets keyboard order on a closed bar', async (_change, next) => {
    const { update, change } = mount()
    await settle()
    await update(next)
    trigger(next[0]!).focus()
    flush()
    expect(walk(bar, 'ArrowRight', 'ArrowLeft', 's')).toEqual(walked(next, 's'))
    expect(change).not.toHaveBeenCalled()
  })

  test.each(updates)(
    '%s leaves the first trigger as the unused tab stop',
    async (_change, next) => {
      const { update } = mount()
      await settle()
      expect(tabStops()).toEqual(['Sage'])
      await update(next)
      expect(tabStops()).toEqual([next[0]])
    }
  )

  test('a key inside an open menu switches in the new order before the observer runs', async () => {
    const { update } = mount({ portal: true, loop: false })
    await open('Sable')
    const settled = update(['Thyme', 'Sable', 'Sage'])
    flush()
    expect(texts(bar)).toEqual(['Thyme', 'Sable', 'Sage'])
    press('ArrowLeft')
    expect(expanded()).toEqual(['Thyme'])
    await settled
    await expectFocus('Thyme action')
  })

  test('prepending keeps focus and the tab stop on the current trigger', async () => {
    // Without wrapping, the first and last positions stay distinguishable.
    const { update } = mount({ loop: false })
    const current = trigger('Sage')
    current.focus()
    flush()
    await update(['Umber', ...initial])
    expect(current).toHaveFocus()
    expect(tabStops()).toEqual(['Sage'])
    press('ArrowLeft')
    expect(focused()).toBe('Umber')
    expect(tabStops()).toEqual(['Umber'])
  })

  test('moving a sibling past the focused trigger keeps focus and continues from its new place', async () => {
    const { update } = mount({ loop: false })
    const current = trigger('Thyme')
    current.focus()
    flush()
    await update(['Sable', 'Thyme', 'Sage'])
    expect(current).toHaveFocus()
    press('ArrowRight')
    expect(focused()).toBe('Sage')
  })

  describe.each([
    ['inline', false],
    ['portaled', true],
  ])('%s popups', (_host, portal) => {
    // Without wrapping, a trigger registered last cannot pass for the first one.
    test.each(updates)('%s before opening sets the switching order', async (_change, next) => {
      const { update, change } = mount({ portal, loop: false })
      await settle()
      await update(next)
      await open(next[0]!)
      const visits = [expanded()]
      for (const key of ['ArrowRight', 'ArrowLeft'])
        for (let step = 1; step < next.length; step++) {
          press(key)
          await settle()
          visits.push(expanded())
          expect(focused()).toBe(`${expanded()[0]} action`)
        }
      const expected = [...next, ...next.toReversed().slice(1)]
      expect(visits).toEqual(expected.map((label) => [label]))
      expect(change.mock.calls).toEqual(expected.map((label) => [label]))
    })

    test.each([
      ['prepending', ['Umber', ...initial], 'Sage', 'ArrowLeft', 'Umber'],
      ['prepending', ['Umber', ...initial], 'Sage', 'ArrowRight', 'Sable'],
      ['reversing', ['Thyme', 'Sable', 'Sage'], 'Sable', 'ArrowLeft', 'Thyme'],
      ['reversing', ['Thyme', 'Sable', 'Sage'], 'Sable', 'ArrowRight', 'Sage'],
    ])(
      '%s to %j while %s is open makes %s switch to %s',
      async (_change, next, opened, key, target) => {
        const { update } = mount({ portal, loop: false })
        await open(opened)
        await update(next)
        expect(expanded()).toEqual([opened])
        expect(focused()).toBe(`${opened} action`)
        press(key)
        expect(expanded()).toEqual([target])
        await expectFocus(`${target} action`)
      }
    )
  })
})
