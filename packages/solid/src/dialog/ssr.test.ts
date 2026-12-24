import solid from '@solidjs/vite-plugin'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

type Family = 'dialog' | 'alert' | 'drawer'

let server: ViteDevServer
let fixture: {
  renderInline(family: Family): string
  renderInlineStream(family: Family): Promise<string>
  renderGenerated(): string
  renderAuthored(): string
}
const diagnostics: unknown[][] = []

beforeAll(async () => {
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    appType: 'custom',
    plugins: [solid({ ssr: true, refresh: false })],
    server: { middlewareMode: true, hmr: false, ws: false },
  })
  fixture = (await server.ssrLoadModule('/src/dialog/ssr-fixture.tsx')) as typeof fixture
})
afterAll(async () => {
  await server?.close()
})
beforeEach(() => {
  diagnostics.length = 0
  for (const method of ['warn', 'error'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void diagnostics.push(args))
})
afterEach(() => {
  vi.restoreAllMocks()
})

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')

for (const [family, role] of [
  ['dialog', 'dialog'],
  ['alert', 'alertdialog'],
  ['drawer', 'dialog'],
] as const) {
  for (const mode of ['string', 'stream'] as const) {
    test(`SSR renders an open inline ${family} Viewport without diagnostics (${mode})`, async () => {
      const html =
        mode === 'string' ? fixture.renderInline(family) : await fixture.renderInlineStream(family)
      expect(diagnostics).toEqual([])
      const document = parse(html)
      const host = document.querySelector('dialog')!
      expect(document.querySelectorAll('dialog')).toHaveLength(1)
      expect(host.hasAttribute('open')).toBe(true)
      expect(host.id).toBe('workflow')
      expect(host.getAttribute('role') ?? 'dialog').toBe(role)
      expect(host.className).toBe('viewport')
      expect(host.dataset.route).toBe('workflow')
      expect(host.getAttribute('aria-labelledby')).toBe('workflow-title')
      expect(host.getAttribute('aria-describedby')).toBe('workflow-help')
      expect(document.getElementById('workflow-title')?.textContent).toBe('Workflow')
      expect(document.getElementById('workflow-help')?.textContent).toBe('Name the draft.')
      const surface = host.querySelector<HTMLElement>('.surface')!
      expect(surface.dataset.surface).toBe('form')
      for (const name of ['id', 'role', 'aria-labelledby', 'aria-describedby'])
        expect(surface.hasAttribute(name)).toBe(false)
      expect(surface.querySelector('input')?.getAttribute('value')).toBe('Server draft')
    })
  }
}

test('SSR links generated title and description IDs on the inline Viewport host', () => {
  const document = parse(fixture.renderGenerated())
  const host = document.querySelector('dialog')!
  expect(document.getElementById(host.getAttribute('aria-labelledby')!)?.textContent).toBe(
    'Workflow'
  )
  expect(document.getElementById(host.getAttribute('aria-describedby')!)?.textContent).toBe(
    'Name the draft.'
  )
  expect(diagnostics).toEqual([])
})

test('SSR gives Content ARIA attributes precedence on the inline Viewport host', () => {
  const host = parse(fixture.renderAuthored()).querySelector('dialog')!
  expect(host.id).toBe('authored')
  expect(host.getAttribute('aria-label')).toBe('Content name')
  expect(host.hasAttribute('aria-labelledby')).toBe(false)
  expect(host.getAttribute('aria-describedby')).toBe('content-help')
  expect(diagnostics).toEqual([])
})
