import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml as append, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./hydration-fixture')

const diagnostics: unknown[][] = []
let serverFixture: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined

beforeAll(async () => {
  const fixture = await loadHydrationFixture<Fixture>('./src/field/hydration-fixture.tsx')
  serverFixture = fixture.server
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
    const client = createClient()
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
      scrollbar: reference('scrollbar', 'aria-controls'),
    }).toEqual({
      decrement: 'quantity',
      increment: 'quantity',
      label: 'quantity',
      submenu: targetId('subtrigger'),
      menu: targetId('trigger'),
      scrollbar: 'messages',
    })
    expect(diagnostics).toEqual([])
  })
}
