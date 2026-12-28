import solid from '@solidjs/vite-plugin'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import type { CommandRootProps } from './index'

let server: ViteDevServer
let fixture: {
  renderDeclarative(props?: CommandRootProps): string
  renderDeclarativeStream(props?: CommandRootProps): Promise<string>
  renderDialog(): string
  renderCustomHost(): { html: string; seen: string[] }
  renderItems(props?: CommandRootProps): string
}
beforeAll(async () => {
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    appType: 'custom',
    plugins: [solid({ ssr: true, refresh: false })],
    server: { middlewareMode: true, hmr: false, ws: false },
  })
  fixture = (await server.ssrLoadModule('/src/command/ssr-fixture.tsx')) as typeof fixture
})
afterAll(async () => {
  await server?.close()
})

/** What the server HTML shows before any client code runs. */
function read(html: string) {
  const document = new DOMParser().parseFromString(html, 'text/html')
  const options = Array.from(document.querySelectorAll('[role=option]'))
  const values = (nodes: Element[]) => nodes.map((node) => node.getAttribute('data-value'))
  const input = document.querySelector('[role=combobox]')!
  const active = document.getElementById(input.getAttribute('aria-activedescendant') ?? '')
  return {
    visible: values(options.filter((node) => !node.hasAttribute('hidden'))),
    disabled: values(options.filter((node) => node.getAttribute('aria-disabled') === 'true')),
    selected: values(options.filter((node) => node.getAttribute('aria-selected') === 'true')),
    marked: values(options.filter((node) => node.hasAttribute('data-active'))),
    active: active?.getAttribute('data-value'),
    groupHidden: document.querySelector('[role=group]')?.hasAttribute('hidden'),
    emptyHidden: document.querySelector('[data-part=empty]')!.hasAttribute('hidden'),
    // The root, the list and Command.Empty all carry data-empty while nothing matches.
    empty: document.querySelectorAll('[data-empty]').length,
  }
}
const all = {
  visible: ['apple', 'pear', 'carrot', 'durian'],
  disabled: ['durian'],
  selected: ['apple'],
  marked: ['apple'],
  active: 'apple',
  groupHidden: false,
  emptyHidden: true,
  empty: 0,
}

test('SSR shows declarative items and their group, and hides Command.Empty', () => {
  const html = fixture.renderDeclarative()
  expect(read(html)).toEqual(all)
  expect(html).not.toContain('xenon-field-')
})

test('SSR filters declarative items by the initial query', () => {
  expect(read(fixture.renderDeclarative({ defaultQuery: 'carrot' }))).toEqual({
    ...all,
    visible: ['carrot'],
    selected: ['carrot'],
    marked: ['carrot'],
    active: 'carrot',
    groupHidden: true,
  })
})

test('SSR shows Command.Empty when the initial query matches no declarative item', () => {
  expect(read(fixture.renderDeclarative({ defaultQuery: 'zzz' }))).toEqual({
    ...all,
    visible: [],
    selected: [],
    marked: [],
    active: undefined,
    groupHidden: true,
    emptyHidden: false,
    empty: 3,
  })
})

test('SSR highlights only the initial active item, wherever it renders', () => {
  expect(read(fixture.renderDeclarative({ defaultActiveValue: 'carrot' }))).toEqual({
    ...all,
    selected: ['carrot'],
    marked: ['carrot'],
    active: 'carrot',
  })
  // A disabled item cannot hold the highlight, so it falls back to the first item.
  expect(read(fixture.renderDeclarative({ activeValue: 'durian' }))).toEqual(all)
})

test('renderToStream serializes the same declarative palette', async () => {
  expect(read(await fixture.renderDeclarativeStream())).toEqual(all)
})

test('SSR shows declarative items in an initially open Command.Dialog', () => {
  expect(read(fixture.renderDialog())).toEqual(all)
})

test('SSR keeps serialization markers away from a custom root host', () => {
  const { html, seen } = fixture.renderCustomHost()
  expect(read(html)).toEqual(all)
  expect(seen).toContain('palette')
  expect(seen.join()).not.toContain('xenon-field-')
})

test('SSR scores each entry of the items prop once', () => {
  const filter = vi.fn(() => 1)
  const state = read(fixture.renderItems({ defaultQuery: 'a', filter }))
  expect(state).toMatchObject({ visible: ['apple', 'pear', 'carrot'], active: 'apple', empty: 0 })
  expect(filter).toHaveBeenCalledTimes(3)
})
