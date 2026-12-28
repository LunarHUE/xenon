import solid from '@solidjs/vite-plugin'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

type Scene = 'field' | 'panel' | 'idle' | 'pendingId' | 'nested'

let server: ViteDevServer
let renderScene: (name: Scene, chunked: boolean) => Promise<string>

beforeAll(async () => {
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    appType: 'custom',
    plugins: [solid({ ssr: true, refresh: false })],
    server: { middlewareMode: true, hmr: false, ws: false },
  })
  ;({ renderScene } = (await server.ssrLoadModule('/src/internal/streaming-ssr-fixture.tsx')) as {
    renderScene: typeof renderScene
  })
}, 60_000)
afterAll(() => server.close())

/** Parses streamed HTML and looks through the inert templates that carry late fragments. */
function parse(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  for (const template of doc.querySelectorAll('template')) template.replaceWith(template.content)
  return doc
}

describe.each([
  ['awaited', false],
  ['chunked', true],
])('%s stream', (_, chunked) => {
  const render = async (name: Scene) => {
    const html = await renderScene(name, chunked)
    expect(html).not.toMatch(/xenon-(field|resizable)-[a-f0-9]{8}-/)
    return parse(html)
  }

  test('resolves associations between parts of a late fragment', async () => {
    const doc = await render('field')
    const control = doc.querySelector('input')!
    expect(doc.querySelector('label')!.getAttribute('for')).toBe('email')
    expect(control.getAttribute('aria-describedby')).toBe('late-description')
    expect(control.hasAttribute('aria-labelledby')).toBe(false)
  })

  test('resolves attributes requested before the root finished', async () => {
    const doc = await render('panel')
    const panel = doc.querySelector('#late-panel')!
    expect(panel.textContent).toContain('Right')
    expect(panel.hasAttribute('inert')).toBe(false)
    expect(panel.getAttribute('style')).toContain('flex:70 1 0px')
    const handle = doc.querySelector('[role="separator"]')!
    expect(handle.getAttribute('tabindex')).toBe('0')
    expect(handle.getAttribute('aria-valuenow')).toBe('30')
  })

  test('keeps forward references out of a boundary that never suspends', async () => {
    const doc = await render('idle')
    expect(doc.querySelector('label')!.getAttribute('for')).toBe('email')
  })

  test('waits for an author ID that is still pending', async () => {
    const doc = await render('pendingId')
    const label = doc.querySelector('label')!
    expect(label.textContent).toContain('Email')
    expect(label.getAttribute('for')).toBe('email')
  })

  test('resolves a fragment nested in a late fragment', async () => {
    const doc = await render('nested')
    expect(doc.querySelector('label')!.getAttribute('for')).toBe('email')
  })
})
