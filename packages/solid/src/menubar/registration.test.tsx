import { cleanup, render } from '@solidjs/testing-library'
import { Match, Show, Switch, createSignal, flush, resetErrorHalt } from 'solid-js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Menubar } from './index'
import type { MenuData } from './registration-fixture'

const errors: string[] = []
beforeEach(() => {
  errors.length = 0
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(globalThis, 'reportError').mockImplementation((error) => void errors.push(String(error)))
})
afterEach(() => {
  cleanup()
  // A halt is global to this copy of Solid and would fail every later test.
  for (let tries = 0; tries < 20; tries++) {
    resetErrorHalt()
    try {
      flush()
      break
    } catch {
      // Retry with the failed computation out of the queue.
    }
  }
  vi.restoreAllMocks()
})
/** Runs an update and records an escaped error, so the assertions after it still run. */
const attempt = async (run: () => void) => {
  try {
    run()
    flush()
    await Promise.resolve()
    flush()
  } catch (error) {
    errors.push(String(error))
  }
}
const press = (el: Element, key: string) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  flush()
}
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!

const Popup = () => (
  <Menubar.Positioner>
    <Menubar.Content data-testid="content">
      <Menubar.Item>Action</Menubar.Item>
    </Menubar.Content>
  </Menubar.Positioner>
)

/** `menu` guards the whole Menu, `trigger` only the Trigger of a Menu that stays. */
function mount(guard: 'menu' | 'trigger', initial: MenuData = { value: 'item' }) {
  const [data, setData] = createSignal<MenuData | undefined>(initial)
  const [count, setCount] = createSignal(0)
  const change = vi.fn()
  render(() => (
    <>
      <output data-testid="count">{count()}</output>
      <Menubar onValueChange={change}>
        <Menubar.Menu value="first">
          <Menubar.Trigger data-testid="first">First</Menubar.Trigger>
          <Popup />
        </Menubar.Menu>
        {guard === 'menu' ? (
          <Show when={data()}>
            <Menubar.Menu value={data()!.value}>
              <Menubar.Trigger id={data()!.id} disabled={data()!.disabled} data-testid="item">
                Item
              </Menubar.Trigger>
              <Popup />
            </Menubar.Menu>
          </Show>
        ) : (
          <Menubar.Menu value="item">
            <Show when={data()}>
              <Menubar.Trigger id={data()!.id} disabled={data()!.disabled} data-testid="item">
                Item
              </Menubar.Trigger>
            </Show>
            <Popup />
          </Menubar.Menu>
        )}
        <Menubar.Menu value="last">
          <Menubar.Trigger data-testid="last">Last</Menubar.Trigger>
          <Popup />
        </Menubar.Menu>
      </Menubar>
    </>
  ))
  flush()
  return { setData, change, bump: () => setCount((n) => n + 1) }
}

test.each([
  ['menu', undefined],
  ['menu', 'item'],
  ['menu', 'first'],
  ['trigger', undefined],
  ['trigger', 'item'],
  ['trigger', 'first'],
] as const)(
  'clearing a Show around the %s with %s open keeps updates running',
  async (guard, open) => {
    const { setData, bump } = mount(guard, { value: 'item', id: 'custom' })
    if (open) await attempt(() => get(open).click())
    for (const count of ['1', '2']) {
      await attempt(() => setData(undefined))
      await attempt(bump)
      expect(errors).toEqual([])
      expect(get('item')).toBeNull()
      expect(get('count')).toHaveTextContent(count)
      get('first').focus()
      flush()
      press(get('first'), 'ArrowRight')
      // An open session moves into the next popup, and a closed bar only moves focus.
      if (open === 'first') {
        expect(get('last')).toHaveAttribute('aria-expanded', 'true')
        await attempt(() => get('first').click())
      } else expect(get('last')).toHaveFocus()
      await attempt(() => setData({ value: 'item', id: 'custom' }))
      expect(errors).toEqual([])
      expect(get('item')).not.toBeNull()
    }
  }
)

test('live value and disabled updates reach the bar without remounting the trigger', async () => {
  const { setData, change } = mount('menu')
  const item = get('item')
  await attempt(() => setData({ value: 'item', disabled: true }))
  expect(item).toHaveAttribute('aria-disabled', 'true')
  get('first').focus()
  flush()
  press(get('first'), 'ArrowRight')
  expect(get('last')).toHaveFocus()

  await attempt(() => setData({ value: 'renamed' }))
  expect(item).not.toHaveAttribute('aria-disabled')
  press(get('last'), 'ArrowLeft')
  expect(item).toHaveFocus()
  await attempt(() => item.click())
  expect(change).toHaveBeenLastCalledWith('renamed')
  expect(item).toHaveAttribute('aria-expanded', 'true')
  // Moving away has to find the open menu under its new value.
  press(item, 'ArrowRight')
  expect(change).toHaveBeenLastCalledWith('last')
  expect(item).toHaveAttribute('aria-expanded', 'false')
  expect(get('item')).toBe(item)
  expect(errors).toEqual([])
})

test('a live trigger ID keeps naming the open menu', async () => {
  const { setData } = mount('menu', { value: 'item', id: 'before' })
  await attempt(() => get('item').click())
  expect(get('content')).toHaveAttribute('aria-labelledby', 'before')
  await attempt(() => setData({ value: 'item', id: 'after' }))
  expect(get('item')).toHaveAttribute('id', 'after')
  expect(get('content')).toHaveAttribute('aria-labelledby', 'after')
})

test('a controlled value and its menu can be renamed together while open', async () => {
  const [value, setValue] = createSignal('draft')
  const change = vi.fn()
  render(() => (
    <Menubar value={value()} onValueChange={change}>
      <Menubar.Menu value={value()}>
        <Menubar.Trigger data-testid="item">Item</Menubar.Trigger>
        <Popup />
      </Menubar.Menu>
    </Menubar>
  ))
  flush()
  const content = get('content')
  await attempt(() => setValue('saved'))
  expect(get('item')).toHaveAttribute('aria-expanded', 'true')
  expect(get('content')).toBe(content)
  expect(change).not.toHaveBeenCalled()
})

test('one signal can clear a controlled value and its open menu', async () => {
  const [data, setData] = createSignal<MenuData | undefined>({ value: 'item', id: 'custom' })
  const [count, setCount] = createSignal(0)
  const change = vi.fn()
  render(() => (
    <>
      <output data-testid="count">{count()}</output>
      <Menubar value={data()?.value ?? null} onValueChange={change}>
        <Show when={data()}>
          <Menubar.Menu value={data()!.value} forceMount={!!data()!.id}>
            <Menubar.Trigger id={data()!.id} data-testid="item">
              Item
            </Menubar.Trigger>
            <Popup />
          </Menubar.Menu>
        </Show>
      </Menubar>
    </>
  ))
  flush()
  expect(get('item')).toHaveAttribute('aria-expanded', 'true')
  await attempt(() => setData(undefined))
  await attempt(() => setCount(1))
  expect(errors).toEqual([])
  expect(get('item')).toBeNull()
  expect(get('count')).toHaveTextContent('1')
  expect(change).not.toHaveBeenCalled()
})

test('removing the open menu ends the session', async () => {
  const { setData, change } = mount('menu')
  await attempt(() => get('item').click())
  await attempt(() => setData(undefined))
  change.mockClear()
  get('first').focus()
  flush()
  press(get('first'), 'ArrowRight')
  expect(get('last')).toHaveAttribute('aria-expanded', 'false')
  expect(change).not.toHaveBeenCalled()
})

test('a replacement menu with the same value survives cleanup of the one it replaced', async () => {
  const [first, setFirst] = createSignal(true)
  render(() => (
    <Menubar>
      <Menubar.Menu value="start">
        <Menubar.Trigger data-testid="start">Start</Menubar.Trigger>
      </Menubar.Menu>
      <Switch>
        <Match when={first()}>
          <Menubar.Menu value="same">
            <Menubar.Trigger>Old</Menubar.Trigger>
          </Menubar.Menu>
        </Match>
        <Match when={!first()}>
          <Menubar.Menu value="same">
            <Menubar.Trigger data-testid="new">New</Menubar.Trigger>
          </Menubar.Menu>
        </Match>
      </Switch>
    </Menubar>
  ))
  flush()
  await attempt(() => setFirst(false))
  get('start').focus()
  flush()
  press(get('start'), 'ArrowRight')
  expect(get('new')).toHaveFocus()
})

test('a trigger that takes over its menu survives cleanup of the previous trigger', async () => {
  const [old, setOld] = createSignal(true)
  const [next, setNext] = createSignal(false)
  render(() => (
    <Menubar>
      <Menubar.Menu value="start">
        <Menubar.Trigger data-testid="start">Start</Menubar.Trigger>
      </Menubar.Menu>
      <Menubar.Menu value="same">
        <Show when={next()}>
          <Menubar.Trigger data-testid="new">New</Menubar.Trigger>
        </Show>
        <Show when={old()}>
          <Menubar.Trigger>Old</Menubar.Trigger>
        </Show>
      </Menubar.Menu>
    </Menubar>
  ))
  flush()
  await attempt(() => setNext(true))
  await attempt(() => setOld(false))
  get('start').focus()
  flush()
  press(get('start'), 'ArrowRight')
  expect(get('new')).toHaveFocus()
})
