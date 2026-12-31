import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./registration-fixture')

let server: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined
const diagnostics: unknown[][] = []

beforeAll(async () => {
  const fixture = await loadHydrationFixture<Fixture>(
    './src/navigation-menu/registration-fixture.tsx'
  )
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

test('item state serializes, hydrates, updates and leaves with its item', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  Object.assign(globalThis, { _$HY: { events: [], completed: new WeakSet(), r: {} } })
  appendServerHtml(
    root,
    server.renderToString(() => server.Page({}))
  )
  const nodes = [...root.querySelectorAll('button,[data-navigation-panel]')]
  const [products, docs, panel, docsPanel] = nodes as HTMLElement[]
  expect(products).toHaveAttribute('aria-expanded', 'true')
  expect(products).toHaveAttribute('aria-controls', panel!.id)
  expect(docs).toHaveAttribute('aria-expanded', 'false')

  const client = createClient()
  const controls = {} as import('./registration-fixture').Controls
  dispose = client.hydrate(() => client.Page({ controls }), root)
  await new Promise((resolve) => setTimeout(resolve, 20))
  const current = () => [...root.querySelectorAll('[data-current] [data-navigation-panel],button')]
  expect(current()).toEqual(nodes)
  expect(products).toHaveAttribute('aria-expanded', 'true')

  controls.setItem({ value: 'renamed' })
  client.flush()
  expect(current()).toEqual(nodes)
  expect(products).toHaveAttribute('aria-expanded', 'false')
  products!.click()
  client.flush()
  expect(products).toHaveAttribute('aria-expanded', 'true')
  expect(panel).not.toHaveAttribute('hidden')

  controls.setItem(undefined)
  client.flush()
  expect(current()).toEqual([docs, docsPanel])
  docs!.click()
  client.flush()
  expect(docsPanel).not.toHaveAttribute('hidden')
  expect(diagnostics).toEqual([])
})
