import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal, Errored, flush, Show } from 'solid-js'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import { Resizable } from './index'

const diagnostics: unknown[][] = []
beforeEach(() => {
  diagnostics.length = 0
  for (const method of ['warn', 'error'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void diagnostics.push(args))
})
afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, '_$HY')
  vi.restoreAllMocks()
  expect(diagnostics).toEqual([])
})

const handle = () => document.querySelector<HTMLElement>('[role="separator"]')!
const range = () =>
  ['valuemin', 'valuenow', 'valuemax'].map((name) => handle().getAttribute(`aria-${name}`))
const key = (name: string) => {
  fireEvent.keyDown(handle(), { key: name })
  flush()
}

test('constraint and label changes update one panel in place without callbacks', () => {
  const [min, setMin] = createSignal(10)
  const [max, setMax] = createSignal(90)
  const [collapsible, setCollapsible] = createSignal(false)
  const [label, setLabel] = createSignal<string | undefined>('Files')
  const change = vi.fn()
  render(() => (
    <Resizable onSizesChange={change} onSizesCommit={change}>
      <Resizable.Panel
        index={0}
        minSize={min()}
        maxSize={max()}
        collapsible={collapsible()}
        aria-label={label()}
      />
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} />
    </Resizable>
  ))
  flush()
  const panels = [...document.querySelectorAll('[data-resizable-panel]')]
  expect(range()).toEqual(['10', '50', '90'])
  setMin(20)
  setMax(80)
  setLabel('Tree')
  flush()
  expect(range()).toEqual(['20', '50', '80'])
  expect(handle()).toHaveAttribute('aria-label', 'Tree')
  setLabel(undefined)
  setCollapsible(true)
  flush()
  expect(handle()).not.toHaveAttribute('aria-label')
  expect(range()[0]).toBe('0')
  expect([...document.querySelectorAll('[data-resizable-panel]')]).toEqual(panels)
  expect(change).not.toHaveBeenCalled()
  key('End')
  expect(change).toHaveBeenCalledExactlyOnceWith([80, 20])
})

test('a replacement that reuses an index keeps its own constraints', () => {
  const [first, setFirst] = createSignal(true)
  render(() => (
    <Resizable panelCount={2}>
      <Show when={first()} fallback={<Resizable.Panel index={0} minSize={30} />}>
        <Resizable.Panel index={0} minSize={20} />
      </Show>
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} />
    </Resizable>
  ))
  for (const isFirst of [true, false, true, false]) {
    setFirst(isFirst)
    flush()
    expect(range()[0]).toBe(isFirst ? '20' : '30')
    expect(document.querySelectorAll('[data-resizable-panel]')).toHaveLength(2)
  }
})

test('a duplicate index still throws to the nearest error boundary while rendering', () => {
  const duplicate = () => (
    <Resizable>
      <Resizable.Panel index={0} />
      <Resizable.Panel index={0} />
    </Resizable>
  )
  render(() => <Errored fallback={(error) => <p>{String(error())}</p>}>{duplicate()}</Errored>)
  expect(document.querySelector('p')).toHaveTextContent('Duplicate Resizable.Panel index 0')
})

test('a duplicate added after mount throws to the nearest error boundary', () => {
  const [show, setShow] = createSignal(false)
  render(() => (
    <Errored fallback={(error) => <p>{String(error())}</p>}>
      <Resizable>
        <Resizable.Panel index={0} minSize={20} />
        <Resizable.Handle index={0} />
        <Resizable.Panel index={1} />
        <Show when={show()}>
          <Resizable.Panel index={0} />
        </Show>
      </Resizable>
    </Errored>
  ))
  flush()
  setShow(true)
  flush()
  expect(document.querySelector('p')).toHaveTextContent('Duplicate Resizable.Panel index 0')
})

describe('server rendering', () => {
  type Fixture = typeof import('./registration-fixture')
  let server: Fixture
  let createClient: () => Fixture
  beforeAll(async () => {
    const fixture = await loadHydrationFixture<Fixture>('./src/resizable/registration-fixture.tsx')
    server = fixture.server
    createClient = fixture.createClient
  }, 30_000)

  test('hydrates constrained panels in place, then updates, removes and restores one', () => {
    const host = document.body.appendChild(document.createElement('div'))
    appendServerHtml(host, server.generateHydrationScript())
    appendServerHtml(
      host,
      server.renderToString(() => server.Page({}))
    )
    const nodes = [...host.querySelectorAll('[data-resizable-panel]')]
    const ids = nodes.map((node) => node.id)
    expect(range()).toEqual(['0', '30', '30'])
    const client = createClient()
    const controls = { setPanel: (_: { min: number } | undefined) => {} }
    const dispose = client.hydrate(() => client.Page({ controls }), host)
    const set = (next: { min: number } | undefined) => {
      controls.setPanel(next)
      client.flush()
    }
    try {
      client.flush()
      expect([...host.querySelectorAll('[data-resizable-panel]')]).toEqual(nodes)
      expect(nodes.map((node) => node.id)).toEqual(ids)
      expect(range()).toEqual(['0', '30', '30'])
      set({ min: 60 })
      expect(range()).toEqual(['0', '40', '40'])
      expect(host.querySelectorAll('[data-resizable-panel]')[1]).toBe(nodes[1])
      set(undefined)
      expect(range()).toEqual(['0', '50', '100'])
      set({ min: 80 })
      expect(range()).toEqual(['0', '20', '20'])
    } finally {
      dispose()
    }
  })

  // The shell is sent before a bounded panel knows its constraint, so only that panel has it.
  test.each([
    ['PendingPage', '50'],
    ['UnboundedPage', '30'],
  ] as const)('%s waits for a pending constraint and claims its index once', async (name, now) => {
    const errors: unknown[] = []
    const min = new Promise<number>((resolve) => setTimeout(resolve, 5, 70))
    const html = await server.renderToStream(() => server[name]({ min }), {
      onError: (error: unknown) => errors.push(error),
    })
    expect(errors).toEqual([])
    expect(html).toContain('Ready')
    expect(html).toContain('flex:70 1 0px')
    expect(html).toContain(`aria-valuenow="${now}"`)
  })
})
test('keyed panel replacement reuses the index and publishes the new constraints', () => {
  const [min, setMin] = createSignal(20)
  render(() => (
    <Resizable panelCount={2}>
      <Show when={min()} keyed>
        {(size) => <Resizable.Panel index={0} minSize={size} />}
      </Show>
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} />
    </Resizable>
  ))
  for (const size of [20, 30, 10]) {
    setMin(size)
    flush()
    expect(document.querySelector('[role="separator"]')).toHaveAttribute(
      'aria-valuemin',
      String(size)
    )
  }
})
