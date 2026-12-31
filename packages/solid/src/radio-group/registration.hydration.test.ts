import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./registration-fixture')

let server: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined
const diagnostics: unknown[][] = []

beforeAll(async () => {
  const fixture = await loadHydrationFixture<Fixture>('./src/radio-group/registration-fixture.tsx')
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
  const stops = () =>
    [...root.querySelectorAll('button')].map((button) => button.getAttribute('tabindex'))
  const values = () =>
    [...root.querySelectorAll<HTMLInputElement>('input')].map((input) => input.value)
  const nodes = [...root.querySelectorAll('*')]
  expect(stops()).toEqual(['0', '-1'])

  const client = createClient()
  const controls = {} as import('./registration-fixture').Controls
  dispose = client.hydrate(() => client.Page({ controls }), root)
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect([...root.querySelectorAll('*')]).toEqual(nodes)
  expect(stops()).toEqual(['0', '-1'])

  controls.setItem({ value: 'b', disabled: true })
  client.flush()
  expect(values()).toEqual(['b', 'last'])
  expect(stops()).toEqual(['-1', '0'])
  controls.setItem({ value: 'b', disabled: false })
  client.flush()
  expect(stops()).toEqual(['0', '-1'])
  expect([...root.querySelectorAll('*')]).toEqual(nodes)

  controls.setItem(undefined)
  client.flush()
  expect(stops()).toEqual(['0'])
  expect(diagnostics).toEqual([])
})
