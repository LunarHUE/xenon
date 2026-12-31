import { afterEach, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import type { Controls } from './hydration-fixture'

type Fixture = typeof import('./hydration-fixture')

let dispose: (() => void) | undefined
afterEach(() => {
  dispose?.()
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, '_$HY')
  vi.restoreAllMocks()
})

test('toolbar and toggle items hydrate in place, update and leave', async () => {
  const diagnostics: unknown[][] = []
  for (const method of ['warn', 'error'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void diagnostics.push(args))
  const { server, createClient } = await loadHydrationFixture<Fixture>(
    './src/toolbar/hydration-fixture.tsx'
  )
  const root = document.body.appendChild(document.createElement('div'))
  appendServerHtml(root, server.generateHydrationScript())
  appendServerHtml(
    root,
    server.renderToString(() => server.Page({}))
  )
  const all = () => [...root.querySelectorAll<HTMLElement>('[data-item], [data-toggle]')]
  const stops = (kind: string) =>
    [...root.querySelectorAll(`[data-${kind}]`)].map((node) => node.getAttribute('tabindex'))
  const nodes = all()
  // Server output ignores registered items, so every item stays reachable by Tab.
  expect(stops('item')).toEqual(['0', '0', '0'])
  expect(stops('toggle')).toEqual(['0', '0'])

  const client = createClient()
  const controls: Controls = { setUser: () => {} }
  dispose = client.hydrate(() => client.Page({ controls }), root)
  client.flush()
  expect(all()).toEqual(nodes)
  expect(stops('item')).toEqual(['0', '-1', '-1'])
  expect(stops('toggle')).toEqual(['0', '-1'])

  const press = (item: string) => {
    const node = root.querySelector<HTMLElement>(`[data-item="${item}"]`)!
    node.focus()
    client.flush()
    node.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    client.flush()
    return (document.activeElement as HTMLElement).dataset['item']
  }
  expect(press('first')).toBe('button')
  controls.setUser({ id: 'locked' })
  client.flush()
  expect(all()).toEqual(nodes)
  expect(root.querySelector('[data-toggle="user"]')!.getAttribute('aria-disabled')).toBe('true')
  expect(press('first')).toBe('link')

  controls.setUser(undefined)
  client.flush()
  expect(all()).toHaveLength(3)
  expect(press('first')).toBe('link')
  controls.setUser({ id: 'bob' })
  client.flush()
  expect(press('first')).toBe('button')
  expect(diagnostics).toEqual([])
})
