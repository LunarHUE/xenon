import solid from '@solidjs/vite-plugin'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, expect, test } from 'vitest'

let server: ViteDevServer
let fixture: typeof import('./ssr-fixture')

beforeAll(async () => {
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    appType: 'custom',
    plugins: [solid({ ssr: true, refresh: false })],
    server: { middlewareMode: true, hmr: false, ws: false },
  })
  fixture = (await server.ssrLoadModule('/src/toggle-group/ssr-fixture.tsx')) as typeof fixture
})
afterAll(async () => {
  await server?.close()
})

/** Reads one attribute from each server-rendered item, in document order. */
function read(html: string, name: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return [...doc.querySelectorAll('[aria-pressed]')].map((item) => item.getAttribute(name))
}

test.each([
  ['with a default value', { defaultValue: 'left' }],
  ['with nothing selected', {}],
  ['when the group is disabled', { defaultValue: 'left', disabled: true }],
  ['on generic hosts', { as: 'div' }],
] as const)('SSR keeps every item reachable by Tab %s', (_, options) => {
  expect(read(fixture.renderGroup(options), 'tabindex')).toEqual(['0', '0', '0'])
})

test('SSR marks only the disabled item, or every item of a disabled group', () => {
  const item = fixture.renderGroup({ defaultValue: 'left' })
  expect(read(item, 'aria-disabled')).toEqual([null, 'true', null])
  expect(read(item, 'data-disabled')).toEqual([null, '', null])
  expect(read(item, 'aria-pressed')).toEqual(['true', 'false', 'false'])

  const group = fixture.renderGroup({ disabled: true })
  expect(read(group, 'aria-disabled')).toEqual(['true', 'true', 'true'])
  expect(read(group, 'data-disabled')).toEqual(['', '', ''])
})

test('SSR gives each host its own button semantics', () => {
  const native = fixture.renderGroup({})
  expect(read(native, 'type')).toEqual(['button', 'button', 'button'])
  expect(read(native, 'role')).toEqual([null, null, null])

  const generic = fixture.renderGroup({ as: 'div' })
  expect(read(generic, 'type')).toEqual([null, null, null])
  expect(read(generic, 'role')).toEqual(['button', 'button', 'button'])
})

test('streamed SSR emits the same item attributes', async () => {
  const html = await fixture.streamGroup({ as: 'div' })
  expect(read(html, 'tabindex')).toEqual(['0', '0', '0'])
  expect(read(html, 'role')).toEqual(['button', 'button', 'button'])
  expect(read(html, 'aria-disabled')).toEqual([null, 'true', null])
})

test('SSR marks disabled items composed with Toolbar.Button', () => {
  const html = fixture.renderToolbarGroup()
  expect(read(html, 'tabindex')).toEqual(['0', '0', '0'])
  expect(read(html, 'aria-disabled')).toEqual([null, 'true', null])
})
