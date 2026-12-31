import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import type { PageProps } from './ordered-collection-fixture'

type Fixture = typeof import('./ordered-collection-fixture')
type Mode = 'client' | 'hydrated'
type Host = PageProps['host']

let fixture: Awaited<ReturnType<typeof loadHydrationFixture<Fixture>>>
let dispose: (() => void) | undefined
const diagnostics: unknown[][] = []

beforeAll(async () => {
  fixture = await loadHydrationFixture<Fixture>('src/radio-group/ordered-collection-fixture.tsx')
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

async function mount(mode: Mode, host: Host, extra: Partial<PageProps> = {}) {
  const { server, createClient } = fixture
  const options: PageProps = { initial: start, host, ...extra }
  const root = document.body.appendChild(document.createElement('div'))
  if (mode === 'hydrated') {
    appendServerHtml(root, server.generateHydrationScript())
    appendServerHtml(
      root,
      server.renderToString(() => server.Page(options))
    )
  }
  const items = () => [...root.querySelectorAll<HTMLElement>('[data-item]')]
  const served = items()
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
    expect(items()).toHaveLength(served.length)
    items().forEach((item, index) => expect(item).toBe(served[index]))
  }
  const item = (value: string) => items().find((node) => node.dataset['item'] === value)!
  return {
    onValueChange,
    settle,
    item,
    outside: root.querySelector<HTMLElement>('main > button')!,
    /** Values of the items in the tab order. */
    stops: () =>
      items()
        .filter((node) => node.getAttribute('tabindex') === '0')
        .map((node) => node.dataset['item']),
    /** Values of the checked native radios or form mirrors. */
    checked: () =>
      [...root.querySelectorAll<HTMLInputElement>('input:checked')].map((input) => input.value),
    press(key: string) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      document.activeElement!.dispatchEvent(event)
      client.flush()
      return event
    },
    /** Commits the DOM without yielding to a MutationObserver. Moving a focused node blurs it. */
    setList(values: readonly string[]) {
      setValues(values)
      client.flush()
      expect(items().map((node) => node.dataset['item'])).toEqual(values)
    },
  }
}
type Page = Awaited<ReturnType<typeof mount>>

const press = (page: Page, key: string) => {
  page.press(key)
  return (document.activeElement as HTMLElement).dataset['item']
}

describe.each<[Mode, Host]>([
  ['client', 'button'],
  ['client', 'div'],
  ['hydrated', 'button'],
])('%s %s radios after a keyed reorder', (mode, host) => {
  test('a key in the same turn starts from the focused item and uses the new order', async () => {
    const page = await mount(mode, host, { value: 'a' })
    page.setList(moved)
    page.item('a').focus()
    expect(press(page, 'ArrowDown')).toBe('c')
    expect(press(page, 'ArrowDown')).toBe('d')
    expect(press(page, 'ArrowUp')).toBe('c')
    expect(press(page, 'Home')).toBe('d')
    expect(press(page, 'End')).toBe('c')
    expect(page.onValueChange.mock.calls).toEqual([['c'], ['d'], ['c'], ['d'], ['c']])
    expect(page.checked()).toEqual(['c'])
  })

  test('navigation skips a disabled item at its new position', async () => {
    const page = await mount(mode, host, { disabled: ['b'] })
    page.setList(moved)
    page.item('d').focus()
    expect(press(page, 'ArrowDown')).toBe('a')
    expect(page.onValueChange.mock.calls).toEqual([['a']])
  })

  test('a readonly group moves focus in the new order without selecting', async () => {
    const page = await mount(mode, host, { value: 'b', readonly: true })
    page.setList(moved)
    page.item('b').focus()
    expect(press(page, 'ArrowDown')).toBe('a')
    expect(press(page, 'ArrowDown')).toBe('c')
    expect(page.onValueChange).not.toHaveBeenCalled()
    expect(page.checked()).toEqual(['b'])
  })
})

describe.each<[Mode, Host]>([
  ['client', 'input'],
  ['client', 'button'],
  ['hydrated', 'input'],
  ['hydrated', 'button'],
])('%s %s tab stop after a keyed reorder', (mode, host) => {
  test('it follows the first enabled item while nothing is selected', async () => {
    const page = await mount(mode, host, { disabled: ['d'] })
    expect(page.stops()).toEqual(['a'])
    page.outside.focus()
    page.setList(moved)
    await page.settle()
    expect(page.stops()).toEqual(['b'])
    page.setList(['c', 'd', 'a'])
    await page.settle()
    expect(page.stops()).toEqual(['c'])
    expect(page.outside).toHaveFocus()
    expect(page.onValueChange).not.toHaveBeenCalled()
  })

  test('it stays on the selected item', async () => {
    const page = await mount(mode, host, { value: 'b' })
    const before = new Map(start.map((value) => [value, page.item(value)]))
    page.setList(moved)
    await page.settle()
    for (const [value, node] of before) expect(page.item(value)).toBe(node)
    expect(page.stops()).toEqual(['b'])
    expect(page.checked()).toEqual(['b'])
    expect(page.onValueChange).not.toHaveBeenCalled()
  })
})

test('native radios leave keys to the browser and still select after a reorder', async () => {
  const page = await mount('client', 'input', { value: 'a' })
  page.setList(moved)
  page.item('a').focus()
  for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End'])
    expect(page.press(key).defaultPrevented).toBe(false)
  expect(page.item('a')).toHaveFocus()
  expect(page.onValueChange).not.toHaveBeenCalled()

  page.item('c').click()
  await page.settle()
  expect(page.onValueChange.mock.calls).toEqual([['c']])
  expect(page.checked()).toEqual(['c'])
  expect(page.stops()).toEqual(['c'])
})
