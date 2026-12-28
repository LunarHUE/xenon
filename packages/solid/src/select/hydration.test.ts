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

test('hydration adopts the server-rendered trigger, which then opens on click', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  root.innerHTML =
    server.generateHydrationScript() + server.renderToString(() => server.ClosedSelect())
  // innerHTML leaves the bootstrap script inert, so run it as a page load would.
  const bootstrap = root.querySelector('script')!
  bootstrap.remove()
  new Function(bootstrap.textContent)()
  const trigger = root.querySelector<HTMLElement>('[role=combobox]')!
  expect(trigger.textContent).toBe('Pear')
  expect(trigger.getAttribute('aria-expanded')).toBe('false')

  dispose = client.hydrate(() => client.ClosedSelect(), root)
  trigger.click()
  await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('true')
  expect(root.querySelector('[role=combobox]')).toBe(trigger)
})
