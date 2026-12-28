import { createRequire } from 'node:module'
import solid from '@solidjs/vite-plugin'
import { build, type Rolldown } from 'vite'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

type Fixture = typeof import('./hydration-fixture')

const diagnostics: unknown[][] = []
let serverFixture: Fixture
let clientCode: string
let dispose: (() => void) | undefined

/**
 * Bundles the fixture with hydration keys for one side. Vitest itself compiles
 * components for client rendering, which cannot claim server markup.
 */
async function bundle(ssr: boolean): Promise<string> {
  const entry = './src/field/hydration-fixture.tsx'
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
  const [serverCode, code] = await Promise.all([bundle(true), bundle(false)])
  clientCode = code
  const exports = {}
  new Function('exports', 'require', serverCode)(exports, createRequire(import.meta.url))
  serverFixture = exports as Fixture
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

/** Streams the fixture, holding its boundaries until the shell has been written. */
async function streamFixture(): Promise<{ shell: string; rest: string }> {
  const chunks: string[] = []
  let release!: (value: string) => void
  const ready = new Promise<string>((resolve) => (release = resolve))
  await new Promise<void>((resolve) => {
    serverFixture
      .renderToStream(() => serverFixture.SuspendedParts({ ready }), {
        onCompleteShell: () => void setTimeout(() => release('ready')),
      })
      .pipe({ write: (chunk: string) => void chunks.push(chunk), end: resolve })
  })
  return { shell: chunks[0]!, rest: chunks.slice(1).join('') }
}

/** Appends streamed HTML the way a parser would, running its inline scripts. */
function append(root: HTMLElement, html: string) {
  const template = document.createElement('template')
  template.innerHTML = html
  const scripts = [...template.content.querySelectorAll('script')].map((script) => {
    script.remove()
    return script.textContent
  })
  root.append(template.content)
  for (const script of scripts) (0, eval)(script)
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
const reference = (name: string, attribute: string) =>
  document.querySelector(`[data-ref="${name}"]`)!.getAttribute(attribute)
const targetId = (name: string) => document.querySelector(`[data-target="${name}"]`)!.id

for (const arrival of ['before', 'after'] as const) {
  test(`references follow parts whose boundary streams ${arrival} hydration`, async () => {
    const { shell, rest } = await streamFixture()
    const root = document.body.appendChild(document.createElement('div'))
    append(root, serverFixture.generateHydrationScript())
    append(root, shell)
    if (arrival === 'before') append(root, rest)
    const nodes = [...document.querySelectorAll('[data-ref]')]
    const client = new Function(`${clientCode};return fixture`)() as Fixture
    dispose = client.hydrate(() => client.SuspendedParts({ ready: Promise.resolve('ready') }), root)
    if (arrival === 'after') {
      await settle()
      expect(document.getElementById('quantity')).toBeNull()
      append(root, rest)
    }
    await settle()

    expect(document.getElementById('quantity')).toBeInstanceOf(HTMLInputElement)
    expect([...document.querySelectorAll('[data-ref]')]).toEqual(nodes)
    expect({
      decrement: reference('decrement', 'aria-controls'),
      increment: reference('increment', 'aria-controls'),
      label: reference('label', 'for'),
      submenu: reference('submenu', 'aria-labelledby'),
      menu: reference('menu', 'aria-labelledby'),
    }).toEqual({
      decrement: 'quantity',
      increment: 'quantity',
      label: 'quantity',
      submenu: targetId('subtrigger'),
      menu: targetId('trigger'),
    })
    expect(diagnostics).toEqual([])
  })
}
