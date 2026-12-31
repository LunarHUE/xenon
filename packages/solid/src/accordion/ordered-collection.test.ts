import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./ordered-collection-fixture')
type Mode = 'client' | 'hydrated'
type Orientation = 'vertical' | 'horizontal'

let fixture: Awaited<ReturnType<typeof loadHydrationFixture<Fixture>>>
let dispose: (() => void) | undefined
const diagnostics: unknown[][] = []

beforeAll(async () => {
  fixture = await loadHydrationFixture<Fixture>('src/accordion/ordered-collection-fixture.tsx')
})
beforeEach(() => {
  diagnostics.length = 0
  for (const method of ['warn', 'error'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void diagnostics.push(args))
})
afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, '_$HY')
  vi.restoreAllMocks()
  expect(diagnostics).toEqual([])
})

const start = ['a', 'b', 'c', 'd']
const moved = ['d', 'b', 'a', 'c']

async function mount(mode: Mode, orientation: Orientation, disabled: readonly string[] = []) {
  const { server, createClient } = fixture
  const options = { initial: start, orientation, disabled }
  const root = document.body.appendChild(document.createElement('div'))
  if (mode === 'hydrated') {
    appendServerHtml(root, server.generateHydrationScript())
    appendServerHtml(
      root,
      server.renderToString(() => server.Page(options))
    )
  }
  const triggers = () => [...root.querySelectorAll('button')]
  const served = triggers()
  const client = createClient()
  const onValueChange = vi.fn()
  let setValues!: (next: readonly string[]) => void
  dispose = client[mode === 'hydrated' ? 'hydrate' : 'render'](
    () => client.Page({ ...options, onValueChange, expose: (setter) => (setValues = setter) }),
    root
  )
  /** Lets observers and settled callbacks run. */
  const settle = async () => {
    client.flush()
    await new Promise((resolve) => setTimeout(resolve))
    client.flush()
  }
  await settle()
  if (mode === 'hydrated') {
    expect(triggers()).toHaveLength(served.length)
    triggers().forEach((trigger, index) => expect(trigger).toBe(served[index]))
  }
  const trigger = (value: string) => triggers().find((node) => node.textContent === value)!
  const press = (key: string) => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    )
    client.flush()
    return document.activeElement!.textContent
  }
  const focus = (value: string) => {
    trigger(value).focus()
    client.flush()
  }
  const [next, previous] =
    orientation === 'vertical' ? ['ArrowDown', 'ArrowUp'] : ['ArrowRight', 'ArrowLeft']
  return {
    onValueChange,
    outside: root.querySelector('input')!,
    panel: () => root.querySelector('[role=region]'),
    settle,
    trigger,
    focus,
    press,
    /** Commits the DOM without yielding to a MutationObserver. */
    setList(values: readonly string[]) {
      setValues(values)
      client.flush()
      expect(triggers().map((node) => node.textContent)).toEqual(values)
    },
    /** Asserts that every navigation key follows the given enabled order. */
    expectOrder(order: readonly string[]) {
      const last = order.at(-1)!
      focus(order[0]!)
      expect(order.slice(1).map(() => press(next!))).toEqual(order.slice(1))
      expect(order.slice(0, -1).map(() => press(previous!))).toEqual(order.slice(0, -1).reverse())
      expect(press('End')).toBe(last)
      expect(press('Home')).toBe(order[0])
    },
  }
}

describe.each<[Mode, Orientation]>([
  ['client', 'vertical'],
  ['client', 'horizontal'],
  ['hydrated', 'vertical'],
])('%s %s Accordion keyed reorder', (mode, orientation) => {
  test('every navigation key follows a reorder', async () => {
    const page = await mount(mode, orientation)
    page.expectOrder(start)
    page.setList(moved)
    await page.settle()
    page.expectOrder(moved)
    expect(page.onValueChange).not.toHaveBeenCalled()
  })

  test('navigation keeps the new order after the focused item is removed', async () => {
    const page = await mount(mode, orientation)
    page.setList(moved)
    await page.settle()
    page.focus('a')
    page.setList(['d', 'b', 'c'])
    await page.settle()
    page.expectOrder(['d', 'b', 'c'])
    expect(page.onValueChange).not.toHaveBeenCalled()
  })

  test('navigation skips a disabled item at its new position', async () => {
    const page = await mount(mode, orientation, ['b'])
    page.expectOrder(['a', 'c', 'd'])
    page.setList(['c', 'a', 'b', 'd'])
    await page.settle()
    page.expectOrder(['c', 'a', 'd'])
    expect(page.onValueChange).not.toHaveBeenCalled()
  })

  test('a key pressed in the turn that moved the items uses the new order', async () => {
    const page = await mount(mode, orientation)
    page.setList(moved)
    page.expectOrder(moved)
  })
})

test('a reorder keeps triggers, the open panel and outside focus without callbacks', async () => {
  const page = await mount('client', 'vertical')
  const before = new Map(start.map((value) => [value, page.trigger(value)]))
  const panel = page.panel()
  expect(panel).toHaveTextContent('b body')
  page.outside.focus()

  page.setList(moved)
  await page.settle()
  for (const [value, node] of before) expect(page.trigger(value)).toBe(node)
  expect(page.panel()).toBe(panel)
  expect(page.trigger('b')).toHaveAttribute('aria-expanded', 'true')
  expect(page.outside).toHaveFocus()
  expect(page.onValueChange).not.toHaveBeenCalled()

  page.trigger('c').click()
  await page.settle()
  expect(page.onValueChange.mock.calls).toEqual([['c']])
})
