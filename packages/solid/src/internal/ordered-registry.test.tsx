import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/web'
import { For, Show, createMemo, createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'

import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import { createOrderedRegistry } from './ordered-registry'
import type { OrderedRegistry } from './ordered-registry'
import { createRegistration } from './registration'

interface Item {
  name: string
  el: Element | null
}

let host: HTMLElement
const disposers: (() => void)[] = []
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
})
afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, '_$HY')
  vi.restoreAllMocks()
})

const names = (items: readonly Item[]) => items.map((item) => item.name).join('')
/** Creates an item whose element is appended to the host. */
const item = (name: string): Item => {
  const el = host.appendChild(document.createElement('i'))
  return { name, el }
}

/** A registry with a memo reading it, which records every publication. */
function setup() {
  const published: string[] = []
  const registry = createRoot((dispose) => {
    disposers.push(dispose)
    const created = createOrderedRegistry<Item>(({ el }) => el)
    // eslint-disable-next-line solid/reactivity -- Run only for its publications.
    createMemo(() => void published.push(names(created.entries())))
    return created
  })
  flush()
  published.length = 0
  return { registry, published }
}

describe('membership and metadata', () => {
  test('publishes a batch once, in host order whatever the registration order', () => {
    const { registry, published } = setup()
    const [a, b, c] = [item('a'), item('b'), item('c')]
    for (const next of [c, a, b]) registry.register(next)
    expect(names(registry.entries())).toBe('')
    expect(names(registry.current())).toBe('abc')
    flush()
    expect(names(registry.entries())).toBe('abc')
    expect(published).toEqual(['abc'])
  })

  test('update publishes in place, including an item mutated in place', () => {
    const { registry, published } = setup()
    const [a, b] = [item('a'), item('b')]
    const first = registry.register(a)
    registry.register(b)
    flush()
    const before = registry.current()

    first.update({ ...a, name: 'A' })
    expect(names(registry.current())).toBe('Ab')
    flush()
    a.name = 'z'
    first.update(a)
    flush()
    expect(published).toEqual(['ab', 'Ab', 'zb'])
    expect(before).toHaveLength(2)
    expect(registry.current()).not.toBe(before)
  })

  test('removal matches the record, even for one item registered twice', () => {
    const { registry, published } = setup()
    const [a, b] = [item('a'), item('b')]
    const first = registry.register(a)
    registry.register(b)
    const second = registry.register(a)
    flush()
    expect(names(registry.current())).toBe('aab')

    first.dispose()
    first.dispose()
    first.update(b)
    flush()
    expect(names(registry.current())).toBe('ab')
    second.dispose()
    flush()
    expect(published).toEqual(['aab', 'ab', 'b'])
  })

  test('a replacement claiming the same value survives the old record', () => {
    const { registry } = setup()
    const old = registry.register(item('a'))
    const replacement = item('a')
    registry.register(replacement)
    old.dispose()
    expect(registry.current()).toEqual([replacement])
  })

  test('an update places a host that arrived after registration, but keeps others still', () => {
    const { registry } = setup()
    const [a, b, c] = [item('a'), item('b'), item('c')]
    const late: Item = { name: 'a', el: null }
    registry.register(b)
    const registration = registry.register(late)
    const last = registry.register(c)
    expect(names(registry.current())).toBe('bac')

    late.el = a.el
    registration.update(late)
    expect(names(registry.current())).toBe('abc')

    // A move is reported by refresh, not by an unrelated metadata change.
    host.prepend(c.el!)
    last.update(c)
    expect(names(registry.current())).toBe('abc')
    expect(names(registry.refresh())).toBe('cab')
  })
})

describe('refresh', () => {
  test('returns fresh items in the event that moved them, before the signal commits', () => {
    const { registry, published } = setup()
    const items = [item('a'), item('b'), item('c')]
    for (const next of items) registry.register(next)
    flush()
    const before = registry.current()

    host.prepend(items[2]!.el!)
    const after = registry.refresh()
    expect(names(after)).toBe('cab')
    expect(names(before)).toBe('abc')
    expect(names(registry.entries())).toBe('abc')
    flush()
    expect(registry.entries()).toBe(after)
    expect(published).toEqual(['abc', 'cab'])
  })

  test('keeps items without a host in their slots, however often it runs', () => {
    const { registry, published } = setup()
    const [a, c] = [item('a'), item('c')]
    for (const next of [c, { name: 'x', el: null }, a]) registry.register(next)
    flush()
    expect(names(registry.entries())).toBe('axc')
    host.prepend(c.el!)
    const moved = registry.refresh()
    expect(names(moved)).toBe('cxa')
    expect(registry.refresh()).toBe(moved)
    flush()
    expect(registry.refresh()).toBe(moved)
    flush()
    expect(published).toEqual(['axc', 'cxa'])
  })

  test('sees registrations, updates and removals from the same event', () => {
    const { registry } = setup()
    const [a, b, c] = [item('a'), item('b'), item('c')]
    const first = registry.register(a)
    const second = registry.register(b)
    flush()
    registry.register(c)
    host.prepend(c.el!)
    second.update({ ...b, name: 'B' })
    first.dispose()
    expect(names(registry.refresh())).toBe('cB')
  })

  test('publishes nothing and keeps the array when no host moved', () => {
    const { registry, published } = setup()
    for (const name of ['a', 'b', 'c']) registry.register(item(name))
    registry.register({ name: 'x', el: null })
    flush()
    published.length = 0
    const before = registry.current()
    expect(registry.refresh()).toBe(before)
    flush()
    expect(registry.entries()).toBe(before)
    expect(published).toEqual([])
  })

  test('tracks nothing, in the registry or in the host projection', () => {
    const [el, setEl] = createSignal<Element | null>(null)
    let runs = 0
    const registry = createRoot((dispose) => {
      disposers.push(dispose)
      const created = createOrderedRegistry<string>(() => el())
      // eslint-disable-next-line solid/reactivity -- Run only to count its reruns.
      createMemo(() => {
        runs++
        created.refresh()
        created.current()
      })
      return created
    })
    registry.register('a')
    flush()
    setEl(host)
    flush()
    expect(runs).toBe(1)
  })
})

describe('growth', () => {
  /** Counts comparisons and host reads for each step, which do not depend on the machine. */
  function measure(count: number) {
    const compare = vi.spyOn(Node.prototype, 'compareDocumentPosition')
    let reads = 0
    const registry = createRoot((dispose) => {
      disposers.push(dispose)
      return createOrderedRegistry<Item>(({ el }) => {
        reads++
        return el
      })
    })
    const cost = (run: () => void) => {
      compare.mockClear()
      reads = 0
      run()
      flush()
      return { compares: compare.mock.calls.length, reads }
    }
    const items = Array.from({ length: count }, (_, index) => item(String(index)))
    const registrations: ReturnType<typeof registry.register>[] = []
    const mount = cost(() => {
      for (const next of items) registrations.push(registry.register(next))
    })
    const unchanged = cost(() => void registry.refresh())
    const update = cost(() => registrations[0]!.update(items[0]!))
    const append = cost(() => void registry.register(item('last')))
    const move = cost(() => {
      host.prepend(items.at(-1)!.el!)
      registry.refresh()
    })
    const remove = cost(() => registrations.forEach((registration) => registration.dispose()))
    compare.mockRestore()
    host.replaceChildren()
    return { mount, unchanged, update, append, move, remove }
  }

  test.each([10, 100, 1000])('mounting and refreshing %i items is linear', (count) => {
    const cost = measure(count)
    expect(cost.mount).toEqual({ compares: count - 1, reads: 2 * count })
    expect(cost.unchanged).toEqual({ compares: count - 1, reads: count })
    expect(cost.update).toEqual({ compares: 0, reads: 1 })
    expect(cost.append).toEqual({ compares: count, reads: count + 2 })
    expect(cost.move.compares).toBeLessThan(4 * count)
    expect(cost.remove).toEqual({ compares: 0, reads: 0 })
  })
})

describe('with createRegistration', () => {
  function Row(props: { registry: OrderedRegistry<Item>; name: string }) {
    const entry: Item = { name: '', el: null }
    createRegistration(
      () => props.name,
      (name) => {
        entry.name = name
        const registration = props.registry.register(entry)
        return {
          update(next) {
            entry.name = next
            registration.update(entry)
          },
          dispose: registration.dispose,
        }
      }
    )
    return <p ref={(node) => (entry.el = node)}>{props.name}</p>
  }
  function mount(view: (registry: OrderedRegistry<Item>) => JSX.Element) {
    let registry!: OrderedRegistry<Item>
    const published: string[] = []
    disposers.push(
      render(() => {
        registry = createOrderedRegistry<Item>(({ el }) => el)
        const text = createMemo(() => {
          const next = names(registry.entries())
          published.push(next)
          return next
        })
        return <main data-names={text()}>{view(registry)}</main>
      }, host)
    )
    flush()
    return { registry, published, text: () => host.querySelector('main')!.dataset['names'] }
  }

  test('inserts, renames and removes a conditional middle child', () => {
    const [user, setUser] = createSignal<{ id: string }>()
    const view = mount((registry) => (
      <>
        <Row registry={registry} name="a" />
        <Show when={user()}>
          <Row registry={registry} name={user()!.id} />
        </Show>
        <Row registry={registry} name="z" />
      </>
    ))
    expect(view.published).toEqual(['', 'az'])
    for (const [next, text] of [
      [{ id: 'm' }, 'amz'],
      [{ id: 'n' }, 'anz'],
      [undefined, 'az'],
    ] as const) {
      setUser(next)
      flush()
      expect(view.text()).toBe(text)
    }
  })

  test('a keyed reorder keeps identities and publishes once refreshed', () => {
    const [values, setValues] = createSignal(['a', 'b', 'c'])
    const view = mount((registry) => (
      <For each={values()}>{(value) => <Row registry={registry} name={value} />}</For>
    ))
    const [a, b, c] = view.registry.current()
    setValues(['c', 'a', 'b'])
    flush()
    expect(view.text()).toBe('abc')
    expect(view.registry.refresh()).toEqual([c, a, b])
    flush()
    expect(view.text()).toBe('cab')
    expect(view.registry.current()[0]).toBe(c)
  })
})

describe('server rendering', () => {
  type Fixture = typeof import('./ordered-registry-fixture')
  type Controls = Parameters<Fixture['Page']>[0]['controls']
  let server: Fixture
  let createClient: () => Fixture

  beforeAll(async () => {
    const fixture = await loadHydrationFixture<Fixture>(
      './src/internal/ordered-registry-fixture.tsx'
    )
    server = fixture.server
    createClient = fixture.createClient
  })
  const rows = () =>
    [...host.querySelectorAll<HTMLElement>('[data-row]')].map((row) => row.dataset['row']).join('')
  const nextTask = () => new Promise((resolve) => setTimeout(resolve))

  test('collects items in render order without a DOM', () => {
    const controls: Controls = {}
    let collected = ''
    server.renderToString(() => [
      server.Page({ controls }),
      () => {
        collected = controls
          .registry!.entries()
          .map(({ value }) => value)
          .join('')
        expect(controls.registry!.refresh()).toBe(controls.registry!.current())
        return ''
      },
    ])
    expect(collected).toBe('abc')
  })

  test('hydrates with matching keys, then follows moves and insertions', async () => {
    appendServerHtml(host, server.generateHydrationScript())
    appendServerHtml(
      host,
      server.renderToString(() => server.Page({ controls: {} }))
    )
    const nodes = [...host.querySelectorAll<HTMLElement>('main, [data-row]')]
    const keys = nodes.map((node) => node.dataset['key'])
    expect(new Set(keys).size).toBe(4)

    const client = createClient()
    const controls: Controls = {}
    disposers.push(client.hydrate(() => client.Page({ controls }), host))
    client.flush()
    const main = host.querySelector('main')!
    const claimed = [...host.querySelectorAll<HTMLElement>('main, [data-row]')]
    expect(claimed).toEqual(nodes)
    expect(claimed.map((node) => node.dataset['key'])).toEqual(keys)
    expect(main.dataset['values']).toBe('abc')
    expect(controls.history).toEqual(['', 'abc'])

    controls.setValues!(['c', 'a', 'b'])
    controls.setExtra!(true)
    client.flush()
    expect(rows()).toBe('xcab')
    await nextTask()
    client.flush()
    expect(main.dataset['values']).toBe('xcab')
  })

  test('places a row that streams in after its siblings hydrated', async () => {
    let resolve!: (value: string) => void
    const pending = new Promise<string>((done) => (resolve = done))
    let html = ''
    const stream = new Promise<void>((done) => {
      server
        .renderToStream(() => server.Page({ controls: {}, pending }))
        .pipe({
          write: (chunk: string) => void (html += chunk),
          end: () => done(),
        })
    })
    await nextTask()
    appendServerHtml(host, server.generateHydrationScript())
    appendServerHtml(host, html)
    html = ''
    const client = createClient()
    const controls: Controls = {}
    disposers.push(
      client.hydrate(() => client.Page({ controls, pending: Promise.resolve('unused') }), host)
    )
    client.flush()
    expect(host.querySelector('main')!.dataset['values']).toBe('abc')

    resolve('s')
    await stream
    appendServerHtml(host, html)
    await vi.waitFor(() => {
      client.flush()
      expect(host.querySelector('main')!.dataset['values']).toBe('sabc')
    })
    expect(rows()).toBe('sabc')
  })
})
