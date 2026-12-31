import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./ordered-collection-fixture')
type Mode = 'client' | 'hydrated'

let fixture: Awaited<ReturnType<typeof loadHydrationFixture<Fixture>>>
let dispose: (() => void) | undefined
const diagnostics: unknown[][] = []

beforeAll(async () => {
  fixture = await loadHydrationFixture<Fixture>('src/command/ordered-collection-fixture.tsx')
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

async function mount(mode: Mode, initial: readonly string[], loop?: boolean) {
  const { server, createClient } = fixture
  const root = document.body.appendChild(document.createElement('div'))
  if (mode === 'hydrated') {
    appendServerHtml(root, server.generateHydrationScript())
    appendServerHtml(
      root,
      server.renderToString(() => server.Page({ initial, loop }))
    )
  }
  const options = () => [...root.querySelectorAll<HTMLElement>('[role=option]')]
  const served = options()
  const client = createClient()
  const onSelect = vi.fn()
  const onItemSelect = vi.fn()
  const onActiveChange = vi.fn()
  let setValues!: (next: readonly string[]) => void
  dispose = client[mode === 'hydrated' ? 'hydrate' : 'render'](
    () =>
      client.Page({
        initial,
        loop,
        onSelect: (value) => onSelect(value),
        onItemSelect,
        onActiveChange,
        expose: (setter) => (setValues = setter),
      }),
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
    expect(options()).toHaveLength(served.length)
    options().forEach((option, index) => expect(option).toBe(served[index]))
  }
  const input = root.querySelector('input')!
  return {
    onSelect,
    onItemSelect,
    onActiveChange,
    settle,
    options,
    /** Dispatches keys back to back, with no flush between them. */
    pressTogether(...keys: string[]) {
      for (const key of keys)
        input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      client.flush()
    },
    /** Commits the DOM without yielding to a MutationObserver. */
    setList(next: readonly string[]) {
      setValues(next)
      client.flush()
      expect(options().map((option) => option.dataset.value)).toEqual(next)
    },
    press(key: string) {
      input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      client.flush()
    },
    /** The highlighted value, once the input and the options agree on it. */
    highlighted() {
      const active = options().filter((option) => option.hasAttribute('data-active'))
      expect(active).toHaveLength(1)
      expect(input.getAttribute('aria-activedescendant')).toBe(active[0]!.id)
      return active[0]!.dataset.value
    },
  }
}

const start = ['Apple', 'Banana', 'Cherry']
const reversed = ['Cherry', 'Banana', 'Apple']

describe.each<Mode>(['client', 'hydrated'])('%s Command keyed reorder', (mode) => {
  test.each([
    ['initial items', start],
    ['items that all mount late', []],
    ['initial items joined by a late one', ['Apple', 'Cherry']],
  ])('navigates and selects in DOM order: %s', async (_, initial) => {
    const page = await mount(mode, initial)
    if (initial !== start) {
      page.setList(start)
      await page.settle()
    }
    const before = page.options()
    page.setList(reversed)
    await page.settle()
    page.options().forEach((option, index) => expect(option).toBe(before[2 - index]))
    expect(page.onSelect).not.toHaveBeenCalled()

    page.press('End')
    expect(page.highlighted()).toBe('Apple')
    page.press('ArrowUp')
    expect(page.highlighted()).toBe('Banana')
    page.press('Home')
    expect(page.highlighted()).toBe('Cherry')
    page.press('ArrowDown')
    expect(page.highlighted()).toBe('Banana')
    page.press('Home')
    page.press('Enter')
    expect(page.onSelect.mock.calls).toEqual([['Cherry']])
    expect(page.onItemSelect.mock.calls).toEqual([['Cherry']])
  })

  test('Home and Enter use the new order in the turn that moved the items', async () => {
    const page = await mount(mode, start)
    page.setList(reversed)
    page.press('Home')
    page.press('Enter')
    expect(page.onSelect.mock.calls).toEqual([['Cherry']])
  })

  test('Home then Enter needs no flush between the keys', async () => {
    const page = await mount(mode, start)
    page.setList(reversed)
    page.pressTogether('Home', 'Enter')
    expect(page.onSelect.mock.calls).toEqual([['Cherry']])
  })

  test('Enter runs the item still shown as highlighted after a same-turn move', async () => {
    const page = await mount(mode, start)
    page.setList(reversed)
    expect(page.highlighted()).toBe('Apple')
    page.press('Enter')
    expect(page.onSelect.mock.calls).toEqual([['Apple']])
  })

  test('arrows start from the highlighted item after a same-turn move', async () => {
    const page = await mount(mode, start)
    page.setList(['Banana', 'Apple', 'Cherry'])
    page.press('ArrowDown')
    expect(page.highlighted()).toBe('Cherry')
    expect(page.onActiveChange.mock.calls).toEqual([['Cherry']])
  })

  test('an arrow with nowhere to go keeps the default highlight on its item', async () => {
    const page = await mount(mode, start, false)
    page.setList(reversed)
    page.press('ArrowDown')
    await page.settle()
    expect(page.highlighted()).toBe('Apple')
    expect(page.onActiveChange).not.toHaveBeenCalled()
  })

  test('End reports the default highlight when that item moved last', async () => {
    const page = await mount(mode, start)
    page.setList(reversed)
    page.press('End')
    await page.settle()
    expect(page.highlighted()).toBe('Apple')
    expect(page.onActiveChange.mock.calls).toEqual([['Apple']])
  })

  test('a highlighted item stays highlighted when it moves', async () => {
    const page = await mount(mode, start)
    page.press('ArrowDown')
    expect(page.highlighted()).toBe('Banana')
    page.onActiveChange.mockClear()

    page.setList(['Banana', 'Apple', 'Cherry'])
    await page.settle()
    expect(page.highlighted()).toBe('Banana')
    expect(page.onActiveChange).not.toHaveBeenCalled()
    page.press('ArrowDown')
    expect(page.highlighted()).toBe('Apple')
  })
})
