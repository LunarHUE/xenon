import solid from '@solidjs/vite-plugin'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, expect, test } from 'vitest'

type Fixture = typeof import('./ssr-fixture')

let server: ViteDevServer
let fixture: Fixture

beforeAll(async () => {
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    appType: 'custom',
    plugins: [solid({ ssr: true, refresh: false })],
    server: { middlewareMode: true, hmr: false, ws: false },
  })
  fixture = (await server.ssrLoadModule('/src/scroll-area/ssr-fixture.tsx')) as Fixture
})
afterAll(() => server.close())

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')

test('SSR retains native overflow and readable content without browser geometry', () => {
  const doc = parse(fixture.renderFixture())
  const viewport = doc.querySelector<HTMLElement>('[role="region"]')!
  expect(viewport.id).toBe('messages')
  expect(viewport.style.overflow).toBe('auto')
  expect(viewport.style.scrollbarWidth).toBe('')
  expect(viewport.textContent).toContain('Readable without JavaScript.')
  expect(doc.querySelector('[role="scrollbar"]')?.getAttribute('aria-controls')).toBe('messages')
})

test('SSR points every scrollbar at its own viewport in any part order', async () => {
  const dangling: Record<string, string[]> = {}
  for (const name of fixture.arrangementNames) {
    for (const [index, html] of (await fixture.renderArrangement(name)).entries()) {
      const all = parse(html)
      // renderToString leaves a suspended boundary on its fallback.
      const roots = [
        all,
        ...[...all.querySelectorAll('template')].map((template) => template.content),
      ]
      const find = (selector: string) =>
        roots.flatMap((root) => [...root.querySelectorAll<HTMLElement>(selector)])
      const bars = find('[role="scrollbar"]')
      if (index === 1) expect(bars.length, name).toBeGreaterThan(0)
      const wrong = bars.filter((bar) => {
        const viewports = find('[data-part="viewport"]').filter(
          (viewport) => viewport.parentElement === bar.closest('[data-part="root"]')
        )
        const expected = viewports[0] ?? find('[data-part="viewport"]')[0]
        return bar.getAttribute('aria-controls') !== expected?.id
      })
      if (wrong.length)
        dangling[`${name} (${index ? 'stream' : 'string'})`] = wrong.map((bar) =>
          bar.getAttribute('aria-controls')!
        )
    }
  }
  expect(dangling).toEqual({})
})
