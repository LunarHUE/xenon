import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml as append, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./hydration-fixture')

const diagnostics: unknown[][] = []
let serverFixture: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined

beforeAll(async () => {
  const fixture = await loadHydrationFixture<Fixture>('./src/shortcuts/hydration-fixture.tsx')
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

/** Streams the fixture, holding its boundary until the shell has been written. */
async function streamFixture(): Promise<{ shell: string; rest: string }> {
  const chunks: string[] = []
  let release!: (value: string) => void
  const ready = new Promise<string>((resolve) => (release = resolve))
  // A server has no document, so shortcuts cannot detect a platform there.
  vi.stubGlobal('document', undefined)
  await new Promise<void>((resolve) => {
    serverFixture
      .renderToStream(() => serverFixture.ShortcutHints({ ready, onFire: () => {} }), {
        onCompleteShell: () => void setTimeout(() => release('ready')),
      })
      .pipe({ write: (chunk: string) => void chunks.push(chunk), end: resolve })
  })
  vi.unstubAllGlobals()
  return { shell: chunks[0]!, rest: chunks.slice(1).join('') }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
const hint = (name: string) => document.querySelector<HTMLElement>(`[data-hint="${name}"]`)!
const read = (name: string) => ({
  aria: hint(name).getAttribute('aria-keyshortcuts'),
  title: hint(name).getAttribute('title'),
  text: hint(name).textContent,
})
const press = (key: string, modifier: 'metaKey' | 'ctrlKey') =>
  hint('save').dispatchEvent(
    new KeyboardEvent('keydown', { key, [modifier]: true, bubbles: true, cancelable: true })
  )

const server = {
  save: { aria: 'Control+S', title: 'Control S', text: 'Ctrl+S' },
  jump: { aria: 'Control+J', title: null, text: 'CtrlJ' },
  late: { aria: 'Control+L', title: 'Control L', text: 'Ctrl+L' },
}
const apple = {
  save: { aria: 'Meta+S', title: 'Command S', text: '⌘+S' },
  jump: { aria: 'Meta+J', title: null, text: '⌘J' },
  late: { aria: 'Meta+L', title: 'Command L', text: '⌘+L' },
}

for (const { platform, expected, fires, silent } of [
  { platform: 'MacIntel', expected: apple, fires: 'metaKey', silent: 'ctrlKey' },
  { platform: 'Linux x86_64', expected: server, fires: 'ctrlKey', silent: 'metaKey' },
] as const) {
  for (const arrival of ['before', 'after'] as const) {
    test(`shortcut hints match the keys that fire on ${platform} when a boundary streams ${arrival} hydration`, async () => {
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)
      const { shell, rest } = await streamFixture()
      const root = document.body.appendChild(document.createElement('div'))
      append(root, serverFixture.generateHydrationScript())
      append(root, shell)
      expect({ save: read('save'), jump: read('jump') }).toEqual({
        save: server.save,
        jump: server.jump,
      })
      if (arrival === 'before') append(root, rest)
      const nodes = [...document.querySelectorAll('[data-hint]')]

      const fired: string[] = []
      const client = createClient()
      dispose = client.hydrate(
        () =>
          client.ShortcutHints({
            ready: Promise.resolve('ready'),
            onFire: (name) => void fired.push(name),
          }),
        root
      )
      if (arrival === 'after') {
        await settle()
        expect({ save: read('save'), jump: read('jump') }).toEqual({
          save: expected.save,
          jump: expected.jump,
        })
        append(root, rest)
      }
      await settle()

      for (const node of nodes) expect(document.contains(node)).toBe(true)
      expect({ save: read('save'), jump: read('jump'), late: read('late') }).toEqual(expected)
      for (const key of ['s', 'l']) press(key, silent)
      expect(fired).toEqual([])
      for (const key of ['s', 'l']) press(key, fires)
      expect(fired).toEqual(['save', 'late'])
      expect(diagnostics).toEqual([])
    })
  }
}
