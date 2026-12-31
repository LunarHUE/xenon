import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import type { PanelKind, SelectionOptions } from './hydration-fixture'

type Fixture = typeof import('./hydration-fixture')

const diagnostics: unknown[][] = []
let server: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined

beforeAll(async () => {
  const fixture = await loadHydrationFixture<Fixture>('./src/tabs/hydration-fixture.tsx')
  server = fixture.server
  createClient = fixture.createClient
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
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
const panel = (value: string) => document.querySelector(`[data-panel="${value}"]`)!
const click = async (selector: string) => {
  document.querySelector<HTMLElement>(selector)!.click()
  await settle()
}

/** Hydrates server markup for one panel variant, checking the server tab stop on the way. */
async function hydrateFixture(kind: PanelKind, stream = false) {
  const code = () => server.PanelTabStop({ kind })
  const html = stream ? await server.renderToStream(code) : server.renderToString(code)
  const root = document.body.appendChild(document.createElement('div'))
  appendServerHtml(root, server.generateHydrationScript() + html)
  const node = panel('a')
  expect(node.getAttribute('tabindex')).toBe('0')
  const client = createClient()
  dispose = client.hydrate(() => client.PanelTabStop({ kind }), root)
  await settle()
  expect(panel('a')).toBe(node)
  expect(diagnostics).toEqual([])
}

for (const kind of ['button', 'link', 'host', 'conditional'] as const)
  for (const stream of [false, true])
    test(`a hydrated ${kind} panel drops the server tab stop (${stream ? 'stream' : 'string'})`, async () => {
      await hydrateFixture(kind, stream)
      expect(panel('a').hasAttribute('tabindex')).toBe(false)
      expect(panel('b').hasAttribute('tabindex')).toBe(false)

      await click('[role="tab"]:last-of-type')
      expect(panel('b').hasAttribute('hidden')).toBe(false)
      expect(panel('b').hasAttribute('tabindex')).toBe(false)
      await click('[role="tab"]')
      expect(panel('a').hasAttribute('hidden')).toBe(false)
      expect(panel('a').hasAttribute('tabindex')).toBe(false)
    })

for (const kind of ['text', 'disabled'] as const)
  test(`a hydrated ${kind} panel keeps its tab stop until it gains focusable content`, async () => {
    await hydrateFixture(kind)
    expect(panel('a').getAttribute('tabindex')).toBe('0')
    await click('#add')
    expect(panel('a').hasAttribute('tabindex')).toBe(false)
  })

test('an author tabindex survives hydration', async () => {
  await hydrateFixture('author')
  expect(panel('a').getAttribute('tabindex')).toBe('0')
})

/** Reads which tabs are selected or tabbable and which panels show, failing if the hooks disagree. */
function selection(root: ParentNode) {
  const of = (selector: string, key: string) =>
    [...root.querySelectorAll<HTMLElement>(selector)].map((node) => node.dataset[key]!)
  const selected = of('[role="tab"][aria-selected="true"]', 'tab')
  const visible = of('[role="tabpanel"]:not([hidden])', 'panel')
  expect(of('[data-tab][data-selected][data-state="active"]', 'tab')).toEqual(selected)
  expect(of('[data-panel][data-selected][data-state="active"]', 'panel')).toEqual(visible)
  expect(of('[data-panel][tabindex="0"]', 'panel')).toEqual(visible)
  return { selected, visible, stops: of('[role="tab"][tabindex="0"]', 'tab') }
}

const only = (value: string, stop = value) => ({
  selected: [value],
  visible: [value],
  stops: [stop],
})

/** Renders and hydrates Selection, returning the selection its server markup showed. */
async function hydrateSelection(options: SelectionOptions, stream = false) {
  const code = () => server.Selection({ options })
  const html = stream ? await server.renderToStream(code) : server.renderToString(code)
  expect(html).not.toContain('xenon-field-')
  const root = document.body.appendChild(document.createElement('div'))
  appendServerHtml(root, server.generateHydrationScript() + html)
  const served = selection(root)
  const nodes = [...root.querySelectorAll('[data-tab], [data-panel]')]
  const client = createClient()
  dispose = client.hydrate(() => client.Selection({ options }), root)
  await settle()
  expect([...root.querySelectorAll('[data-tab], [data-panel]')]).toEqual(nodes)
  expect(diagnostics).toEqual([])
  return served
}

for (const controlled of [false, true])
  for (const panelsFirst of [false, true])
    for (const stream of [false, true])
      test(`a ${controlled ? 'controlled value' : 'defaultValue'} without a tab falls back to the first tab (${panelsFirst ? 'panels' : 'list'} first, ${stream ? 'stream' : 'string'})`, async () => {
        const options = { value: 'c', c: 'absent', controlled, panelsFirst } as const
        expect(await hydrateSelection(options, stream)).toEqual(only('a'))
        expect(selection(document)).toEqual(only('a'))
        await click('[data-tab="b"]')
        expect(selection(document)).toEqual(only('b'))
        await click('[data-tab="a"]')
        expect(selection(document)).toEqual(only('a'))
      })

test('a selection takes effect when its tab mounts after hydration', async () => {
  await hydrateSelection({ value: 'c', c: 'absent' })
  await click('#toggle')
  expect(selection(document)).toEqual(only('c'))
  await click('#toggle')
  expect(selection(document)).toEqual(only('a'))
})

test('component hosts settle on one panel when the selection has no tab', async () => {
  await hydrateSelection({ value: 'c', c: 'absent', component: true })
  expect(selection(document)).toEqual(only('a'))
})

for (const [options, value] of [
  [{ value: 'c' }, 'c'],
  [{ value: 'c', component: true }, 'c'],
  [{ value: 'b', controlled: true }, 'b'],
  [{ value: 'b', panelsFirst: true }, 'b'],
  [{}, 'a'],
  [{ component: true }, 'a'],
  [{ panelsFirst: true }, 'a'],
] as const)
  test(`hydration keeps the served selection for ${JSON.stringify(options)}`, async () => {
    expect(await hydrateSelection(options)).toEqual(only(value))
    expect(selection(document)).toEqual(only(value))
  })

test('a disabled selected tab keeps its panel and leaves the tab stop to an enabled tab', async () => {
  expect(await hydrateSelection({ value: 'c', c: 'disabled' })).toEqual(only('c', 'a'))
  expect(selection(document)).toEqual(only('c', 'a'))
})

for (const [name, options, served, hydrated] of [
  ['first tab', { late: ['a'] }, 'b', 'a'],
  ['selected tab', { value: 'c', late: ['c'] }, 'a', 'c'],
  ['other tab', { value: 'a', late: ['b'] }, 'a', 'a'],
  ['every tab', { value: 'b', late: ['a', 'b', 'c'] }, 'b', 'b'],
] as const)
  test(`one tab and panel are selected when the ${name} streams late`, async () => {
    expect(await hydrateSelection(options, true)).toEqual(only(served))
    expect(selection(document)).toEqual(only(hydrated))
    await click('[data-tab="b"]')
    expect(selection(document)).toEqual(only('b'))
    await click('[data-tab="a"]')
    expect(selection(document)).toEqual(only('a'))
  })

for (const from of ['settled', 'effect', 'child'] as const)
  for (const [served, value] of [
    ['a', 'b'],
    ['b', 'a'],
  ] as const)
    for (const stream of [false, true])
      test(`a controlled value changed from ${served} to ${value} while hydrating leaves one tab selected (${from}, ${stream ? 'stream' : 'string'})`, async () => {
        const options = { value: served, controlled: true, restore: { value, from } }
        expect(await hydrateSelection(options, stream)).toEqual(only(served))
        expect(selection(document)).toEqual(only(value))
        await click('[data-tab="c"]')
        expect(selection(document)).toEqual(only('c'))
      })

test('a tab enabled while hydrating drops the served disabled state', async () => {
  const restore = { value: 'b', from: 'settled' } as const
  await hydrateSelection({ value: 'a', controlled: true, c: 'disabled', restore })
  const tab = document.querySelector('[data-tab="c"]')!
  expect(tab.hasAttribute('disabled')).toBe(false)
  expect(tab.hasAttribute('data-disabled')).toBe(false)
})

test('hydrated tabs navigate in moved order before and after the observer runs', async () => {
  const observe = vi.spyOn(MutationObserver.prototype, 'observe')
  await hydrateSelection({ value: 'a' })
  const tab = (value: string) => document.querySelector<HTMLElement>(`[data-tab="${value}"]`)!
  const root = document.querySelector('main')!.firstElementChild
  expect(observe.mock.calls.filter(([target]) => target === root)).toHaveLength(1)
  const right = (value: string) => {
    tab(value).focus()
    tab(value).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    )
  }
  tab('a').after(tab('c'))
  right('a')
  await settle()
  expect(document.activeElement).toBe(tab('c'))
  expect(selection(document)).toEqual(only('c'))

  tab('a').before(tab('c'))
  await settle()
  right('c')
  await settle()
  expect(selection(document)).toEqual(only('a'))
})
