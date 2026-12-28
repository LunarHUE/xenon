import solid from '@solidjs/vite-plugin'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

type Fixture = typeof import('./server-write-fixture')

let server: ViteDevServer
let fixture: Fixture
const diagnostics: string[] = []

beforeAll(async () => {
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    appType: 'custom',
    plugins: [solid({ ssr: true, refresh: false })],
    server: { middlewareMode: true, hmr: false, ws: false },
  })
  fixture = (await server.ssrLoadModule('/src/internal/server-write-fixture.tsx')) as Fixture
  // The fixture imports most of the package, which can outlast the 10s hook default.
}, 180_000)
afterAll(async () => {
  await server?.close()
})
beforeEach(() => {
  diagnostics.length = 0
  for (const method of ['warn', 'error'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void diagnostics.push(args.join(' ')))
})
afterEach(() => {
  vi.restoreAllMocks()
})

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')

// Solid reports SERVER_WRITE once per process, so one test covers every case and a
// failure names only the first component that wrote.
test('SSR writes no signals while parts register and dispose', async () => {
  for (const name of fixture.names) {
    fixture.renderString(name)
    await fixture.renderStream(name)
    expect(diagnostics, name).toEqual([])
  }
})

test('SSR omits the active descendant when its virtual row is outside the window', () => {
  const document = parse(fixture.renderString('command virtual'))
  expect(document.getElementById('xenon-command-0-item-row-50')).toBeNull()
  const input = document.getElementById('control')!
  expect(input.getAttribute('role')).toBe('combobox')
  expect(input.hasAttribute('aria-activedescendant')).toBe(false)
})

test('SSR marks a Command list and a later input busy while Loading is rendered', () => {
  const document = parse(fixture.renderString('command loading'))
  expect(document.querySelector('[role=listbox]')?.getAttribute('aria-busy')).toBe('true')
  expect(document.getElementById('control')?.getAttribute('aria-busy')).toBe('true')
})
