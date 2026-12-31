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

describe.each<[Mode, Host]>([
  ['client', 'button'],
  ['client', 'div'],
  ['hydrated', 'button'],
])('%s %s focused tab stop', (mode, host) => {
  test.each([false, true])(
    'it keeps the stop until focus leaves (readonly: %s)',
    async (readonly) => {
      const page = await mount(mode, host, { readonly })
      page.item('a').focus()
      page.setList(['c', 'a', 'b', 'd'])
      expect(page.item('a')).toHaveFocus()
      await page.settle()
      expect(page.stops()).toEqual(['a'])
      // A new item registers before the observer runs.
      page.setList(['new', 'c', 'a', 'b', 'd'])
      expect(page.item('a')).toHaveFocus()
      expect(page.stops()).toEqual(['a'])
      await page.settle()
      expect(page.stops()).toEqual(['a'])

      page.outside.focus()
      await page.settle()
      expect(page.stops()).toEqual(['new'])
      expect(page.onValueChange).not.toHaveBeenCalled()
    }
  )

  test('a selection takes the stop from the focused item', async () => {
    const page = await mount(mode, host)
    page.item('a').focus()
    page.setList(['c', 'a', 'b', 'd'])
    await page.settle()
    page.item('b').click()
    await page.settle()
    expect(page.item('a')).toHaveFocus()
    expect(page.stops()).toEqual(['b'])
  })

  test('removing the focused item gives the stop to the first item', async () => {
    const page = await mount(mode, host)
    page.item('a').focus()
    page.setList(['c', 'a', 'b', 'd'])
    await page.settle()
    page.setList(['c', 'b', 'd'])
    await page.settle()
    expect(page.stops()).toEqual(['c'])
  })

  test('a move that drops focus gives the stop to the first item', async () => {
    const page = await mount(mode, host)
    const a = page.item('a')
    a.focus()
    page.setList(['b', 'c', 'd', 'a'])
    // Whichever nodes the list moved, detach this one so that it loses focus.
    const next = a.nextSibling
    const parent = a.parentNode!
    a.remove()
    parent.insertBefore(a, next)
    expect(a).not.toHaveFocus()
    await page.settle()
    expect(page.stops()).toEqual(['b'])
  })

  test('readonly navigation without a selection leaves the stop in place', async () => {
    const page = await mount(mode, host, { readonly: true })
    page.item('a').focus()
    expect(press(page, 'ArrowDown')).toBe('b')
    await page.settle()
    expect(page.stops()).toEqual(['a'])
  })

  test('switching windows keeps the stop on the active element', async () => {
    const page = await mount(mode, host)
    const a = page.item('a')
    a.focus()
    page.setList(['c', 'a', 'b', 'd'])
    await page.settle()
    a.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await page.settle()
    expect(page.stops()).toEqual(['a'])
  })
})

test('focused native radios still give the tab stop to the first item', async () => {
  const page = await mount('client', 'input')
  page.item('a').focus()
  page.setList(['c', 'a', 'b', 'd'])
  expect(page.item('a')).toHaveFocus()
  await page.settle()
  expect(page.stops()).toEqual(['c'])
})

test('disposal removes the focus listeners', async () => {
  const added = vi.spyOn(HTMLElement.prototype, 'addEventListener')
  const removed = vi.spyOn(HTMLElement.prototype, 'removeEventListener')
  const page = await mount('client', 'button')
  const group = page.item('a').parentElement!
  /** Focus listeners the spied method received for the group. */
  const calls = (spy: typeof added | typeof removed) =>
    spy.mock.calls.filter(
      ([type], index) => spy.mock.contexts[index] === group && type.startsWith('focus')
    )
  expect(calls(added).map(([type]) => type)).toEqual(['focusin', 'focusout'])
  expect(calls(removed)).toEqual([])
  dispose!()
  dispose = undefined
  await page.settle()
  expect(calls(removed)).toEqual(calls(added))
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
