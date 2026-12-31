import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import { Accordion } from './index'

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

const trigger = (name: string) =>
  [...document.querySelectorAll('button')].find((node) => node.textContent === name)!
const down = (name: string, settle: () => void = flush) => {
  trigger(name).focus()
  // The focus report must land first, or the key moves from the previous active item.
  settle()
  trigger(name).dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
  )
}
const item = (value: string, disabled = false) => (
  <Accordion.Item value={value} disabled={disabled}>
    <Accordion.Trigger>{value}</Accordion.Trigger>
    <Accordion.Panel>{`${value} body`}</Accordion.Panel>
  </Accordion.Item>
)

test('a disabled change keeps the item, its position, its focus and its open panel', () => {
  const [disabled, setDisabled] = createSignal(false)
  render(() => (
    <Accordion defaultValue="b">
      {item('a')}
      <Accordion.Item value="b" disabled={disabled()}>
        <Accordion.Trigger as="div">b</Accordion.Trigger>
        <Accordion.Panel>b body</Accordion.Panel>
      </Accordion.Item>
      {item('c')}
    </Accordion>
  ))
  flush()
  const host = document.querySelector<HTMLElement>('div[aria-expanded]')!
  const panel = document.querySelector('[role="region"]')
  for (const off of [true, false, true, false]) {
    setDisabled(off)
    flush()
    expect(document.querySelector('div[aria-expanded]')).toBe(host)
    expect(host).toHaveAttribute('aria-expanded', 'true')
    expect(host.hasAttribute('data-disabled')).toBe(off)
    expect(document.querySelector('[role="region"]')).toBe(panel)
    down('a')
    flush()
    expect(document.activeElement).toBe(off ? trigger('c') : host)
  }
})

test('an item disabled from the start renders disabled before it registers', () => {
  render(() => <Accordion>{item('a', true)}</Accordion>)
  expect(trigger('a')).toBeDisabled()
})

test('an item added in the middle takes its place in document order', () => {
  const [show, setShow] = createSignal(false)
  render(() => (
    <Accordion>
      {item('a')}
      <Show when={show()}>{item('b')}</Show>
      {item('c')}
    </Accordion>
  ))
  flush()
  setShow(true)
  flush()
  down('a')
  flush()
  expect(trigger('b')).toHaveFocus()
  down('b')
  flush()
  expect(trigger('c')).toHaveFocus()
})

test('a replacement that reuses a value keeps its own registration', () => {
  const [first, setFirst] = createSignal(true)
  render(() => (
    <Accordion>
      {item('a')}
      <Show when={first()} fallback={item('same')}>
        {item('same', true)}
      </Show>
      {item('c')}
    </Accordion>
  ))
  flush()
  for (const isFirst of [true, false, true, false]) {
    setFirst(isFirst)
    flush()
    expect(trigger('same').disabled).toBe(isFirst)
    down('a')
    flush()
    expect(trigger(isFirst ? 'c' : 'same')).toHaveFocus()
  }
})

test('hydrates server items in place, then updates, removes and restores one', async () => {
  const { server, createClient } = await loadHydrationFixture<
    typeof import('./registration-fixture')
  >('./src/accordion/registration-fixture.tsx')
  const host = document.body.appendChild(document.createElement('div'))
  appendServerHtml(host, server.generateHydrationScript())
  appendServerHtml(
    host,
    server.renderToString(() => server.Page({}))
  )
  const nodes = [...host.querySelectorAll('button')]
  const ids = nodes.map((node) => node.id)
  expect(nodes.map((node) => node.disabled)).toEqual([false, true, false])
  expect(new Set(ids).size).toBe(3)

  const client = createClient()
  const controls = { setItem: (_: { off: boolean } | undefined) => {} }
  const dispose = client.hydrate(() => client.Page({ controls }), host)
  const moves = (target: string) => {
    client.flush()
    down('first', client.flush)
    client.flush()
    expect(trigger(target)).toHaveFocus()
  }
  try {
    moves('last')
    expect([...host.querySelectorAll('button')]).toEqual(nodes)
    expect(nodes.map((node) => node.id)).toEqual(ids)
    controls.setItem({ off: false })
    moves('middle')
    expect(trigger('middle')).toBe(nodes[1])
    controls.setItem(undefined)
    moves('last')
    expect(host.querySelectorAll('button')).toHaveLength(2)
    controls.setItem({ off: false })
    moves('middle')
  } finally {
    dispose()
  }
}, 30_000)
