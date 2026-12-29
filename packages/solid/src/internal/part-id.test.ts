import solid from '@solidjs/vite-plugin'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'

type Fixture = typeof import('./part-id-fixture')

const names = ['tabs', 'tabs with panels first', 'accordion', 'collapsible'] as const
const author = { trigger: 'my-trigger', panel: 'my-panel' }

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
  fixture = (await server.ssrLoadModule('/src/internal/part-id-fixture.tsx')) as Fixture
  // The first transform of the package can outlast the 10s hook default on a busy machine.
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
  expect(diagnostics).toEqual([])
})

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')
const ids = (html: string) => [...parse(html).querySelectorAll('[id]')].map((node) => node.id)

/** Reads the parts labelled A, and requires every reference in the page to resolve. */
function parts(html: string) {
  const document = parse(html)
  for (const name of ['aria-controls', 'aria-labelledby'])
    for (const node of document.querySelectorAll(`[${name}]`))
      expect(document.getElementById(node.getAttribute(name)!), node.outerHTML).not.toBeNull()
  const find = (text: string) =>
    [...document.querySelectorAll('[id]')].find((node) => node.textContent === text)!
  return { trigger: find('A'), panel: find('Panel A') }
}

test('the fixture renders every case below', () => {
  expect(fixture.names).toEqual(names)
})

describe.each(names)('SSR %s', (name) => {
  /** Collapsible content has no accessible name, so only its trigger holds a reference. */
  const labelled = name !== 'collapsible'

  test.each([
    ['both author ids', author],
    ['an author trigger id', { trigger: 'my-trigger' }],
    ['an author panel id', { panel: 'my-panel' }],
    ['generated ids', {}],
  ])('points each part at its partner with %s', async (_, supplied: Partial<typeof author>) => {
    for (const html of [
      fixture.renderString(name, supplied),
      await fixture.renderStream(name, supplied),
    ]) {
      const { trigger, panel } = parts(html)
      if (supplied.trigger) expect(trigger.id).toBe(supplied.trigger)
      if (supplied.panel) expect(panel.id).toBe(supplied.panel)
      expect(trigger.getAttribute('aria-controls')).toBe(panel.id)
      expect(panel.getAttribute('aria-labelledby')).toBe(labelled ? trigger.id : null)
    }
  })

  test('leaves the generated ids of other parts unchanged', () => {
    const generated = ids(fixture.renderString(name, {}))
    const replaced = ids(fixture.renderString(name, author))
    expect(replaced).toHaveLength(generated.length)
    replaced.forEach((id, index) => {
      if (id !== author.trigger && id !== author.panel) expect(id).toBe(generated[index])
    })
  })

  test('streams author ids that resolve asynchronously', async () => {
    const { trigger, panel } = parts(await fixture.renderPendingIds(name, author))
    expect(trigger.id).toBe(author.trigger)
    expect(panel.id).toBe(author.panel)
    expect(trigger.getAttribute('aria-controls')).toBe(author.panel)
    expect(panel.getAttribute('aria-labelledby')).toBe(labelled ? author.trigger : null)
  })
})

describe.each([
  ['tabs', 'aria-labelledby', 'trigger'],
  ['accordion', 'aria-labelledby', 'trigger'],
  ['collapsible trigger', 'aria-controls', 'panel'],
] as const)('a late boundary in SSR %s', (name, attribute, partner) => {
  test.each([
    ['author ids', author],
    ['generated ids', {}],
  ])('refers to its partner in the shell with %s', async (_, supplied: Partial<typeof author>) => {
    const piped = await fixture.pipeLate(name, supplied)
    expect(parse(piped).querySelector('template')).not.toBeNull()
    for (const html of [await fixture.renderLate(name, supplied), piped]) {
      const document = parse(html)
      // Queries skip template content, where a piped boundary waits for its script.
      const roots = [document, ...[...document.querySelectorAll('template')].map((t) => t.content)]
      const all = (selector: string) =>
        roots.flatMap((root) => [...root.querySelectorAll(selector)])
      const labels = { trigger: 'A', panel: 'Panel A' }
      const target = all('[id]').find((node) => node.textContent === labels[partner])!
      const late = all(`[${attribute}]`).find((node) => node.textContent !== labels[partner])!
      if (supplied[partner]) expect(target.id).toBe(supplied[partner])
      expect(late.getAttribute(attribute)).toBe(target.id)
      expect(html).not.toContain('xenon-field-')
    }
  })
})

test('SSR escapes author ids in references', () => {
  const quoted = { trigger: 'a"b', panel: '<c&d>' }
  for (const name of names) {
    const { trigger, panel } = parts(fixture.renderString(name, quoted))
    expect(trigger.id).toBe(quoted.trigger)
    expect(trigger.getAttribute('aria-controls')).toBe(quoted.panel)
    expect(panel.id).toBe(quoted.panel)
  }
})

test('SSR gives an accordion panel no name when it is not a region', () => {
  const { trigger, panel } = parts(fixture.renderWithoutRegions(author))
  expect(trigger.getAttribute('aria-controls')).toBe(author.panel)
  expect(panel.hasAttribute('aria-labelledby')).toBe(false)
})
