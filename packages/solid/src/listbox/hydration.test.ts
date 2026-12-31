import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'

type Fixture = typeof import('./hydration-fixture')
let fixture: Awaited<ReturnType<typeof loadHydrationFixture<Fixture>>>
beforeAll(async () => {
  fixture = await loadHydrationFixture<Fixture>('src/listbox/hydration-fixture.tsx')
})
afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

test('hydration keeps server items, then updates and removes a conditional one', async () => {
  const warn = vi.spyOn(console, 'warn')
  const error = vi.spyOn(console, 'error')
  const { server, createClient } = fixture
  const root = document.createElement('div')
  document.body.append(root)
  appendServerHtml(root, server.generateHydrationScript())
  appendServerHtml(
    root,
    server.renderToString(() => server.Page({}))
  )
  const options = () => [...root.querySelectorAll<HTMLElement>('[role=option]')]
  const values = () => options().map((option) => option.dataset.value)
  const marked = () =>
    options()
      .filter((option) => option.matches('[data-active], [data-highlighted]'))
      .map((option) => option.dataset.value)
  const rendered = options()
  expect(values()).toEqual(['alpha', 'beta', 'gamma'])
  expect(marked()).toEqual(['alpha'])

  const client = createClient()
  const controls = {} as import('./hydration-fixture').Controls
  const dispose = client.hydrate(() => client.Page({ controls }), root)
  const settle = async () => {
    client.flush()
    await Promise.resolve()
    client.flush()
  }
  await settle()
  expect(options()).toEqual(rendered)
  expect(options().every((option, index) => option === rendered[index])).toBe(true)
  expect(marked()).toEqual(['alpha'])

  controls.setItem({ id: 'delta' })
  await settle()
  expect(values()).toEqual(['alpha', 'delta', 'gamma'])
  expect(options()[1]).toBe(rendered[1])
  controls.setItem(undefined)
  await settle()
  expect(values()).toEqual(['alpha', 'gamma'])
  controls.setItem({ id: 'beta' })
  await settle()
  expect(values()).toEqual(['alpha', 'beta', 'gamma'])
  expect(marked()).toEqual(['alpha'])
  dispose()
  expect(warn).not.toHaveBeenCalled()
  expect(error).not.toHaveBeenCalled()
})

test('hydrated options are observed once and navigate in moved order', async () => {
  const observe = vi.spyOn(MutationObserver.prototype, 'observe')
  const { server, createClient } = fixture
  const root = document.createElement('div')
  document.body.append(root)
  appendServerHtml(root, server.generateHydrationScript())
  appendServerHtml(
    root,
    server.renderToString(() => server.Page({}))
  )
  const client = createClient()
  const dispose = client.hydrate(() => client.Page({}), root)
  client.flush()
  const listbox = root.querySelector('[role=listbox]')!
  expect(observe.mock.calls.map(([target]) => target)).toEqual([listbox])

  const option = (value: string) =>
    root.querySelector<HTMLElement>(`[role=option][data-value=${value}]`)!
  option('alpha').after(option('gamma'))
  option('alpha').focus()
  option('alpha').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
  )
  client.flush()
  expect(document.activeElement).toBe(option('gamma'))
  dispose()
})
