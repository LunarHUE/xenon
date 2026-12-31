import { createRequire } from 'node:module'
import solid from '@solidjs/vite-plugin'
import { build, type Rolldown } from 'vite'
import { afterEach, beforeAll, expect, test } from 'vitest'

type Fixture = typeof import('./hydration-fixture')

let server: Fixture
let client: Fixture
let dispose: (() => void) | undefined

/**
 * Bundles the fixture with hydration keys for one side. Vitest itself compiles
 * components for client rendering, which cannot claim server markup.
 */
async function bundle(ssr: boolean): Promise<string> {
  const entry = './src/select/hydration-fixture.tsx'
  const result = await build({
    configFile: false,
    root: process.cwd(),
    logLevel: 'silent',
    plugins: [solid({ ssr: true, refresh: false })],
    ssr: { noExternal: true },
    build: ssr
      ? {
          write: false,
          minify: false,
          ssr: entry,
          rolldownOptions: { output: { format: 'cjs', codeSplitting: false } },
        }
      : { write: false, minify: false, lib: { entry, formats: ['iife'], name: 'fixture' } },
  })
  const [{ output }] = [result].flat() as [Rolldown.RolldownOutput]
  return output[0].code
}

beforeAll(async () => {
  const [serverCode, clientCode] = await Promise.all([bundle(true), bundle(false)])
  const exports = {}
  new Function('exports', 'require', serverCode)(exports, createRequire(import.meta.url))
  server = exports as Fixture
  client = new Function(`${clientCode};return fixture`)() as Fixture
})
afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, '_$HY')
})

/** Puts the server markup in the page and runs its hydration bootstrap. */
function load(html: string) {
  const root = document.body.appendChild(document.createElement('div'))
  root.innerHTML = server.generateHydrationScript() + html
  // innerHTML leaves the bootstrap script inert, so run it as a page load would.
  const bootstrap = root.querySelector('script')!
  bootstrap.remove()
  new Function(bootstrap.textContent)()
  return root
}

test('hydration adopts the server-rendered trigger, which then opens on click', async () => {
  const root = load(server.renderToString(() => server.ClosedSelect()))
  const trigger = root.querySelector<HTMLElement>('[role=combobox]')!
  expect(trigger.textContent).toBe('Pear')
  expect(trigger.getAttribute('aria-expanded')).toBe('false')

  dispose = client.hydrate(() => client.ClosedSelect(), root)
  trigger.click()
  await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('true')
  expect(root.querySelector('[role=combobox]')).toBe(trigger)
})

test.each(['select', 'combobox'] as const)(
  'hydration adopts open %s options and keeps their author IDs live',
  async (name) => {
    const root = load(server.renderToString(() => server.openPopups[name]()))
    const control = root.querySelector<HTMLElement>('[role=combobox]')!
    const rows = [...root.querySelectorAll('[role=option]')]
    expect(rows).toHaveLength(2)
    const ids = rows.map((row) => row.id)
    expect(ids[1]).toBe('row-pear')

    dispose = client.hydrate(() => client.openPopups[name](), root)
    client.flush()
    await Promise.resolve()
    client.flush()
    expect([...root.querySelectorAll('[role=option]')]).toEqual(rows)
    expect(rows.map((row) => row.id)).toEqual(ids)
    const seen = new Set<Element | null>()
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowDown']) {
      control.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      client.flush()
      seen.add(document.getElementById(control.getAttribute('aria-activedescendant') ?? ''))
    }
    expect(seen).toEqual(new Set(rows))
  }
)

test('server markup names an active option only when it is rendered, and hydration agrees', async () => {
  const active = (root: Element) =>
    root.querySelector('[role=combobox]')!.getAttribute('aria-activedescendant')
  const rendered = load(server.renderToString(() => server.openPopups.select()))
  expect(active(rendered)).toBe('row-pear')
  dispose = client.hydrate(() => client.openPopups.select(), rendered)
  client.flush()
  await Promise.resolve()
  client.flush()
  expect(active(rendered)).toBe('row-pear')
  dispose()
  rendered.remove()

  const missing = load(server.renderToString(() => server.UnrenderedActive()))
  expect(active(missing)).toBeNull()
  dispose = client.hydrate(() => client.UnrenderedActive(), missing)
  client.flush()
  await Promise.resolve()
  client.flush()
  expect(active(missing)).toBeNull()
})
