import solid from '@solidjs/vite-plugin'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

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
  fixture = (await server.ssrLoadModule('/src/radio-group/ssr-fixture.tsx')) as Fixture
})
afterAll(async () => {
  await server?.close()
})

/** Read one attribute of every item, keyed by value. */
function read(html: string, attribute: string): Record<string, string | null> {
  const template = document.createElement('template')
  template.innerHTML = html
  const roots = [
    template.content,
    ...[...template.content.querySelectorAll('template')].map((node) => node.content),
  ]
  const items = roots.flatMap((root) => [...root.querySelectorAll('[data-item]')])
  return Object.fromEntries(
    items.map((item) => [item.getAttribute('data-item'), item.getAttribute(attribute)])
  )
}

describe('native radios', () => {
  test('leave the server tab stop to the browser', () => {
    for (const options of [{ defaultValue: 'b' }, {}])
      expect(read(fixture.renderGroup(options), 'tabindex')).toEqual({ a: null, b: null, c: null })
  })

  test('serialize their own disabled state and the group state', () => {
    const own = fixture.renderGroup({ defaultValue: 'b', off: ['c'] })
    expect(read(own, 'disabled')).toEqual({ a: null, b: null, c: '' })
    expect(read(own, 'data-disabled')).toEqual({ a: null, b: null, c: '' })
    const group = fixture.renderGroup({ defaultValue: 'b', disabled: true })
    expect(read(group, 'disabled')).toEqual({ a: '', b: '', c: '' })
  })
})

for (const host of ['button', 'div'] as const) {
  describe(`${host} radios`, () => {
    test('serialize one tab stop', () => {
      const stops = (options: Parameters<Fixture['renderGroup']>[0]) =>
        read(fixture.renderGroup({ ...options, host }), 'tabindex')
      expect(stops({ defaultValue: 'b' })).toEqual({ a: '-1', b: '0', c: '-1' })
      expect(stops({ value: 'c' })).toEqual({ a: '-1', b: '-1', c: '0' })
      expect(stops({ value: 'c', readonly: true })).toEqual({ a: '-1', b: '-1', c: '0' })
      expect(stops({})).toEqual({ a: '0', b: '-1', c: '-1' })
      expect(stops({ off: ['a'] })).toEqual({ a: '-1', b: '0', c: '-1' })
      expect(stops({ defaultValue: 'c', off: ['c'] })).toEqual({ a: '0', b: '-1', c: '-1' })
      expect(stops({ defaultValue: 'missing' })).toEqual({ a: '0', b: '-1', c: '-1' })
      expect(stops({ defaultValue: 'b', disabled: true })).toEqual({ a: '-1', b: '-1', c: '-1' })
    })

    test('serialize disabled items', () => {
      const html = fixture.renderGroup({ defaultValue: 'b', off: ['c'], host })
      const attribute = host === 'button' ? 'disabled' : 'aria-disabled'
      expect(read(html, attribute)).toEqual({
        a: null,
        b: null,
        c: host === 'button' ? '' : 'true',
      })
      expect(read(html, 'data-disabled')).toEqual({ a: null, b: null, c: '' })
    })
  })
}

test('component hosts receive real tab stops that keep the group reachable', () => {
  const html = fixture.renderGroup({ defaultValue: 'b', off: ['c'], host: 'component' })
  expect(read(html, 'tabindex')).toMatchObject({ b: '0', c: '-1' })
  expect(read(html, 'aria-disabled')).toEqual({ a: null, b: null, c: 'true' })
  expect(read(fixture.renderGroup({ host: 'component' }), 'tabindex')).toEqual({
    a: '0',
    b: '-1',
    c: '-1',
  })
})

test('streamed items carry their own disabled state and tab stop', async () => {
  const late = await fixture.streamGroup({ defaultValue: 'c', host: 'button' })
  expect(read(late, 'tabindex')).toMatchObject({ b: '-1', c: '0' })
  const off = await fixture.streamGroup({ off: ['c'], host: 'button' })
  expect(read(off, 'tabindex')).toEqual({ a: '0', b: '-1', c: '-1' })
  expect(read(off, 'disabled')).toEqual({ a: null, b: null, c: '' })
  expect(late + off).not.toContain('xenon-field-')
})
