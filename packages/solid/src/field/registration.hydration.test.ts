import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./registration-fixture')

let server: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined
const diagnostics: unknown[][] = []

beforeAll(async () => {
  const fixture = await loadHydrationFixture<Fixture>('./src/field/registration-fixture.tsx')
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

test('custom part IDs serialize, hydrate, update and leave with their part', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  Object.assign(globalThis, { _$HY: { events: [], completed: new WeakSet(), r: {} } })
  appendServerHtml(
    root,
    server.renderToString(() => server.Page({}))
  )
  const control = root.querySelector('[data-control]')!
  const references = () => [
    control.getAttribute('aria-labelledby'),
    control.getAttribute('aria-describedby'),
  ]
  const nodes = [...root.querySelectorAll('*')]
  expect(references()).toEqual(['label-a', 'description-a static error-a'])

  const client = createClient()
  const controls = {} as import('./registration-fixture').Controls
  dispose = client.hydrate(() => client.Page({ controls }), root)
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect([...root.querySelectorAll('*')]).toEqual(nodes)
  expect(references()).toEqual(['label-a', 'description-a static error-a'])

  controls.setPart({ id: 'b' })
  client.flush()
  expect(references()).toEqual(['label-b', 'description-b static error-b'])
  expect([...root.querySelectorAll('*')]).toEqual(nodes)

  controls.setPart(undefined)
  client.flush()
  expect(references()).toEqual([null, 'static'])
  expect(diagnostics).toEqual([])
})
