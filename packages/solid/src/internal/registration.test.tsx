import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/web'
import {
  For,
  Match,
  Show,
  Switch,
  createContext,
  createMemo,
  createRoot,
  createSignal,
  flush,
  onSettled,
  useContext,
} from 'solid-js'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'

import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import { createRegistration, type Registration } from './registration'

interface Snapshot {
  value: string
  disabled: boolean
}
interface Row {
  key: number
  snapshot: Snapshot
}

/** A parent that keeps rows in a signal and derives from them in a memo, as roots do. */
function createRegistry() {
  let next = 0
  const events: string[] = []
  const history: string[] = []
  const [rows, setRows] = createSignal<readonly Row[]>([], { ownedWrite: true })
  const register = (snapshot: Snapshot): Registration<Snapshot> => {
    const key = next++
    events.push(`register ${key} ${snapshot.value}`)
    setRows((all) => [...all, { key, snapshot }])
    return {
      update(changed) {
        events.push(`update ${key} ${changed.value}`)
        setRows((all) => all.map((row) => (row.key === key ? { key, snapshot: changed } : row)))
      },
      dispose() {
        events.push(`dispose ${key}`)
        setRows((all) => all.filter((row) => row.key !== key))
      },
    }
  }
  return { rows, register, events, history }
}
type Registry = ReturnType<typeof createRegistry>
const RegistryContext = createContext<Registry>()

function Parent(props: { registry: Registry; children: JSX.Element }) {
  const text = createMemo(() => {
    const summary = props.registry
      .rows()
      .map((row) => `${row.key}:${row.snapshot.value}${row.snapshot.disabled ? '!' : ''}`)
      .join(' ')
    props.registry.history.push(summary)
    return summary
  })
  return (
    // eslint-disable-next-line solid/reactivity -- Each test passes one fixed registry.
    <RegistryContext value={props.registry}>
      <main data-rows={text()}>{props.children}</main>
    </RegistryContext>
  )
}

function Child(props: { value: string; disabled?: boolean; title?: string }) {
  const registry = useContext(RegistryContext)
  createRegistration(
    () => ({ value: props.value, disabled: props.disabled ?? false }),
    (snapshot) => registry.register(snapshot)
  )
  return <p title={props.title}>{props.value}</p>
}

let dispose: (() => void) | undefined
let host: HTMLElement

function mount(view: () => JSX.Element) {
  const registry = createRegistry()
  const [count, setCount] = createSignal(0)
  dispose = render(
    () => (
      <>
        <Parent registry={registry}>{view()}</Parent>
        <output>{count()}</output>
      </>
    ),
    host
  )
  flush()
  return {
    ...registry,
    text: () => host.querySelector('main')!.dataset['rows'],
    children: () => [...host.querySelectorAll('p')].map((node) => node.textContent),
    /** Fails when an earlier error halted the reactive graph. */
    expectLive() {
      setCount((value) => value + 1)
      flush()
      expect(host.querySelector('output')!.textContent).toBe(String(count()))
    },
  }
}

const diagnostics: unknown[][] = []
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
  diagnostics.length = 0
  for (const method of ['warn', 'error'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void diagnostics.push(args))
})
afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, '_$HY')
  vi.restoreAllMocks()
  expect(diagnostics).toEqual([])
})

describe('publishing', () => {
  test('registers each child once, in creation order', () => {
    const view = mount(() => (
      <>
        <Child value="a" />
        <Child value="b" disabled />
      </>
    ))
    expect(view.events).toEqual(['register 0 a', 'register 1 b'])
    expect(view.text()).toBe('0:a 1:b!')
    // One pass before the children exist and one for the whole batch.
    expect(view.history).toEqual(['', '0:a 1:b!'])
  })

  test('updates in place without a transient removal', () => {
    const [value, setValue] = createSignal('a')
    const [disabled, setDisabled] = createSignal(false)
    const view = mount(() => (
      <>
        <Child value={value()} disabled={disabled()} />
        <Child value="z" />
      </>
    ))
    view.events.length = view.history.length = 0
    setValue('b')
    setDisabled(true)
    flush()
    expect(view.events).toEqual(['update 0 b'])
    expect(view.history).toEqual(['0:b! 1:z'])
    expect(view.children()).toEqual(['b', 'z'])
  })

  test('skips updates for equal snapshots and unread props', () => {
    const [source, setSource] = createSignal({ value: 'a', title: 'one' })
    const view = mount(() => <Child value={source().value} title={source().title} />)
    setSource({ value: 'a', title: 'two' })
    flush()
    expect(host.querySelector('p')!.title).toBe('two')
    expect(view.events).toEqual(['register 0 a'])
    expect(view.history).toEqual(['', '0:a'])
  })

  test('settles when a child prop derives from the registry it publishes to', () => {
    const registry = createRegistry()
    dispose = render(
      () => (
        <Parent registry={registry}>
          <Child value={`of ${registry.rows().length}`} />
        </Parent>
      ),
      host
    )
    flush()
    expect(registry.events).toEqual(['register 0 of 0', 'update 0 of 1'])
  })

  test('accepts an equality for snapshots with nested values', () => {
    const updates: string[][] = []
    const [keywords, setKeywords] = createSignal(['a'])
    dispose = createRoot((disposeRoot) => {
      createRegistration(
        () => [...keywords()],
        () => ({ update: (next) => void updates.push(next), dispose() {} }),
        (a, b) => a.join() === b.join()
      )
      return disposeRoot
    })
    flush()
    setKeywords(['a'])
    flush()
    expect(updates).toEqual([])
    setKeywords(['a', 'b'])
    flush()
    expect(updates).toEqual([['a', 'b']])
  })

  test('does not track signals read while registering or updating', () => {
    const [value, setValue] = createSignal('a')
    const [other, setOther] = createSignal(0)
    const seen: string[] = []
    dispose = createRoot((disposeRoot) => {
      createRegistration(value, (first) => {
        seen.push(`${first}${other()}`)
        return { update: (next) => void seen.push(`${next}${other()}`), dispose() {} }
      })
      return disposeRoot
    })
    flush()
    setOther(1)
    flush()
    expect(seen).toEqual(['a0'])
    setValue('b')
    flush()
    setOther(2)
    flush()
    expect(seen).toEqual(['a0', 'b1'])
  })
})

describe('timing', () => {
  test('publishes after refs attach and the DOM holds the new value', () => {
    const [value, setValue] = createSignal('a')
    const seen: string[] = []
    function Probe() {
      let element: HTMLElement | undefined
      const record = (phase: string, snapshot: string) =>
        seen.push(`${phase} ${snapshot} ${element?.isConnected} ${element?.textContent}`)
      createRegistration(value, (first) => {
        record('register', first)
        return { update: (next) => void record('update', next), dispose() {} }
      })
      return <p ref={(node) => void (element = node)}>{value()}</p>
    }
    dispose = render(() => <Probe />, host)
    flush()
    setValue('b')
    expect(seen).toEqual(['register a true a'])
    flush()
    expect(seen).toEqual(['register a true a', 'update b true b'])
  })

  test('publishes before an onSettled created after it', () => {
    let seen: number | undefined
    function After() {
      const registry = useContext(RegistryContext)
      onSettled(() => void (seen = registry.events.length))
      return null
    }
    mount(() => (
      <>
        <Child value="a" />
        <After />
      </>
    ))
    expect(seen).toBe(1)
  })
})

describe('disposal', () => {
  interface User {
    id: string
  }
  const guards: Record<string, (user: () => User | undefined) => JSX.Element> = {
    'Show with direct props': (user) => (
      <Show when={user()}>
        <Child value={user()!.id} disabled={user()!.id === 'x'} />
      </Show>
    ),
    'Show with a callback accessor': (user) => (
      <Show when={user()}>{(current) => <Child value={current().id} />}</Show>
    ),
    'Match with a callback accessor': (user) => (
      <Switch>
        <Match when={user()}>{(current) => <Child value={current().id} />}</Match>
      </Switch>
    ),
    'keyed Show': (user) => (
      <Show when={user()} keyed>
        {(current) => <Child value={current.id} />}
      </Show>
    ),
  }

  test.each(Object.entries(guards))('%s removes, remounts and stays reactive', (name, guard) => {
    const [user, setUser] = createSignal<User | undefined>({ id: 'b' })
    const view = mount(() => (
      <>
        <Child value="a" />
        {guard(user)}
      </>
    ))
    expect(view.text()).toBe('0:a 1:b')

    setUser({ id: 'c' })
    flush()
    const key = name === 'keyed Show' ? 2 : 1
    expect(view.text()).toBe(`0:a ${key}:c`)

    setUser(undefined)
    flush()
    expect(view.text()).toBe('0:a')
    expect(view.children()).toEqual(['a'])
    view.expectLive()

    setUser({ id: 'd' })
    flush()
    expect(view.text()).toBe(`0:a ${key + 1}:d`)
    expect(view.children()).toEqual(['a', 'd'])
    view.expectLive()
  })

  test('a registry of live prop getters still fails, so the cases above are meaningful', () => {
    const [user, setUser] = createSignal<User | undefined>({ id: 'b' })
    const [reads, setReads] = createSignal<(() => string)[]>([], { ownedWrite: true })
    function Getter(props: { value: string }) {
      onSettled(() => {
        // eslint-disable-next-line solid/reactivity -- The unsafe pattern this helper replaces.
        setReads([() => props.value])
        return () => setReads([])
      })
      return null
    }
    let failure: unknown
    const stop = createRoot((disposeRoot) => {
      const values = createMemo(() => {
        try {
          return reads().map((read) => read())
        } catch (error) {
          failure = error
          return []
        }
      })
      const view = (
        <Show when={user()}>
          <Getter value={user()!.id} />
        </Show>
      )
      render(() => <main data-rows={values().join()}>{view}</main>, host)
      return disposeRoot
    })
    flush()
    expect(failure).toBeUndefined()
    setUser(undefined)
    flush()
    expect(failure).toBeInstanceOf(Error)
    stop()
  })

  test('a replacement in the same flush keeps its own record for a reused value', () => {
    const [first, setFirst] = createSignal(true)
    const view = mount(() => (
      <Show when={first()} fallback={<Child value="same" disabled />}>
        <Child value="same" />
      </Show>
    ))
    setFirst(false)
    flush()
    expect(view.events).toEqual(['register 0 same', 'dispose 0', 'register 1 same'])
    expect(view.text()).toBe('1:same!')
    view.expectLive()
  })

  test('a keyed list keeps surviving records through removal and reorder', () => {
    const [values, setValues] = createSignal(['a', 'b', 'c'])
    const view = mount(() => <For each={values()}>{(value) => <Child value={value} />}</For>)
    view.events.length = 0
    setValues(['c', 'a'])
    flush()
    expect(view.children()).toEqual(['c', 'a'])
    expect(view.events).toEqual(['dispose 1'])
    // Position is the registry's job. A reorder publishes nothing.
    expect(view.text()).toBe('0:a 2:c')
  })

  test('disposes once and publishes nothing afterwards', () => {
    const [value, setValue] = createSignal('a')
    const view = mount(() => <Child value={value()} />)
    dispose!()
    dispose!()
    setValue('b')
    flush()
    expect(view.events).toEqual(['register 0 a', 'dispose 0'])
  })

  test('never registers a child disposed before its first effect', () => {
    const events: string[] = []
    createRoot((disposeRoot) => {
      createRegistration(
        () => 'a',
        () => {
          events.push('register')
          return { update() {}, dispose: () => void events.push('dispose') }
        }
      )
      disposeRoot()
    })
    flush()
    expect(events).toEqual([])
  })
})

describe('server rendering', () => {
  type Fixture = typeof import('./registration-fixture')
  let server: Fixture
  let createClient: () => Fixture
  const log = (): Parameters<Fixture['Page']>[0]['log'] => ({ events: [], snapshots: () => [] })

  beforeAll(async () => {
    const fixture = await loadHydrationFixture<Fixture>('./src/internal/registration-fixture.tsx')
    server = fixture.server
    createClient = fixture.createClient
  })

  test('registers synchronously and disposes with the render', () => {
    const current = log()
    server.renderToString(() => server.Page({ log: current }))
    expect(current.events.slice(0, 3)).toEqual(['register first', 'register ada', 'register last'])
    // Solid chooses the disposal order, so a registry must not depend on it.
    expect(current.events.slice(3).sort()).toEqual(['dispose ada', 'dispose first', 'dispose last'])
  })

  test('registers a pending child once its value resolves', async () => {
    const current = log()
    const html = await server.renderToStream(() =>
      server.PendingPage({ log: current, value: Promise.resolve('late') })
    )
    expect(html).toContain('late')
    expect(current.events.filter((event) => event.startsWith('register'))).toEqual([
      'register late',
    ])
  })

  test('hydrates with matching keys, then updates and removes in a production bundle', () => {
    appendServerHtml(host, server.generateHydrationScript())
    appendServerHtml(
      host,
      server.renderToString(() => server.Page({ log: log() }))
    )
    const nodes = [...host.querySelectorAll<HTMLElement>('[data-row]')]
    const keys = nodes.map((node) => node.dataset['key'])
    expect(new Set(keys).size).toBe(3)

    const client = createClient()
    const current = log()
    const controls = { setUser: (_: { id: string } | undefined) => {} }
    dispose = client.hydrate(() => client.Page({ log: current, controls }), host)
    client.flush()
    const rows = () => [...host.querySelectorAll<HTMLElement>('[data-row]')]
    expect(rows()).toEqual(nodes)
    expect(rows().map((node) => node.dataset['key'])).toEqual(keys)
    expect(current.events).toEqual(['register first', 'register ada', 'register last'])
    expect(host.querySelector('main')!.dataset['values']).toBe('first,ada,last')

    controls.setUser({ id: 'bob' })
    client.flush()
    expect(current.snapshots()[1]).toEqual({ value: 'bob', id: 'row-bob' })
    expect(rows()[1]).toBe(nodes[1])
    expect(nodes[1]!.id).toBe('row-bob')

    controls.setUser(undefined)
    client.flush()
    expect(host.querySelector('main')!.dataset['values']).toBe('first,last')
    expect(rows()).toHaveLength(2)

    controls.setUser({ id: 'cyd' })
    client.flush()
    expect(host.querySelector('main')!.dataset['values']).toBe('first,last,cyd')
    expect(current.events.slice(3)).toEqual(['update bob', 'dispose bob', 'register cyd'])
  })
})
