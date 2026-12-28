import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import type { PanelKind } from './hydration-fixture'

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
