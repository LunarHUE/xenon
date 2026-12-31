import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./registration-fixture')

let server: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined
const diagnostics: unknown[][] = []

beforeAll(async () => {
  const fixture = await loadHydrationFixture<Fixture>('./src/menubar/registration-fixture.tsx')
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

test('menu state serializes, hydrates, updates and leaves with its menu', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  Object.assign(globalThis, { _$HY: { events: [], completed: new WeakSet(), r: {} } })
  appendServerHtml(
    root,
    server.renderToString(() => server.Page({}))
  )
  const bar = root.querySelector('[role=menubar]')!
  const triggers = () => [...bar.querySelectorAll('[aria-haspopup=menu]')]
  const read = (name: string) => triggers().map((trigger) => trigger.getAttribute(name))
  const nodes = triggers()
  expect(read('aria-expanded')).toEqual(['true', 'false'])
  expect(read('tabindex')).toEqual(['0', '-1'])
  expect(root.querySelector('[role=menu]')).toHaveAttribute('aria-labelledby', 'file')

  const client = createClient()
  const controls = {} as import('./registration-fixture').Controls
  dispose = client.hydrate(() => client.Page({ controls }), root)
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(triggers()).toEqual(nodes)
  expect(read('aria-expanded')).toEqual(['true', 'false'])
  expect(root.querySelector('[role=menu]')).toHaveAttribute('aria-labelledby', 'file')

  controls.setMenu({ value: 'renamed', disabled: true, id: 'renamed' })
  client.flush()
  expect(triggers()).toEqual(nodes)
  expect(read('id')[0]).toBe('renamed')
  expect(read('aria-expanded')).toEqual(['false', 'false'])
  expect(read('tabindex')).toEqual(['-1', '0'])

  controls.setMenu(undefined)
  client.flush()
  expect(triggers()).toEqual([nodes[1]])
  expect(read('tabindex')).toEqual(['0'])
  expect(diagnostics).toEqual([])
})
