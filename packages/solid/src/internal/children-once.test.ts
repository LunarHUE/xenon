import { afterEach, beforeAll, expect, test } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import { names } from './children-once-fixture'

type Fixture = typeof import('./children-once-fixture')

let server: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined

beforeAll(async () => {
  const fixture = await loadHydrationFixture<Fixture>('./src/internal/children-once-fixture.tsx')
  server = fixture.server
  createClient = fixture.createClient
})
afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, '_$HY')
})

/** Counts how many probes one step creates. */
async function count(fixture: Fixture, step: () => unknown): Promise<number> {
  fixture.runs.probe = 0
  await step()
  await new Promise((resolve) => setTimeout(resolve))
  return fixture.runs.probe
}

test.each(names)('%s creates JSX children once per render', async (name) => {
  const root = document.body.appendChild(document.createElement('div'))
  let html = ''
  const string = await count(server, () => {
    html = server.renderToString(() => server.view(name))
  })
  const stream = await count(server, () => server.renderToStream(() => server.view(name)))

  appendServerHtml(root, server.generateHydrationScript() + html)
  const probe = root.querySelector('b')!
  expect(probe.textContent).toBe('probe')
  const client = createClient()
  const hydrated = await count(client, () => {
    dispose = client.hydrate(() => client.view(name), root)
  })
  expect(root.querySelector('b')).toBe(probe)
  dispose?.()
  root.replaceChildren()

  const rendered = await count(client, () => {
    dispose = client.render(() => client.view(name), root)
  })
  expect({ string, stream, hydrated, rendered }).toEqual({
    string: 1,
    stream: 1,
    hydrated: 1,
    rendered: 1,
  })
})
