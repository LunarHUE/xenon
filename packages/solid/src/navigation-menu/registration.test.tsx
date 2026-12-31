import { cleanup, render } from '@solidjs/testing-library'
import { Match, OBSERVE, Show, Switch, createSignal, flush, resetErrorHalt } from 'solid-js'
import { attribution } from 'solid-js/attribution'
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { NavigationMenu as Nav } from './navigation-menu'
import type { ItemData } from './registration-fixture'

const errors: string[] = []
beforeEach(() => {
  errors.length = 0
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(globalThis, 'reportError').mockImplementation((error) => void errors.push(String(error)))
  // Panel tab stops need a layout box, which jsdom never reports.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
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
  vi.useRealTimers()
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
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
/** Shift+Tab from the first panel link focuses the trigger the root resolves for the selection. */
const returnsTo = (link: string, trigger: string) => {
  get(link).focus()
  get(link).dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
  )
  flush()
  expect(get(trigger)).toHaveFocus()
}

function mount(initial: ItemData = { value: 'item' }) {
  const [data, setData] = createSignal<ItemData | undefined>(initial)
  const [count, setCount] = createSignal(0)
  const change = vi.fn()
  render(() => (
    <>
      <output data-testid="count">{count()}</output>
      <Nav openDelay={100} onValueChange={change}>
        <Nav.List>
          <Show when={data()}>
            <Nav.Item value={data()!.value}>
              <Nav.Trigger id="live-trigger" disabled={data()!.disabled} data-testid="item">
                Item
              </Nav.Trigger>
            </Nav.Item>
          </Show>
          <Nav.Item value="last">
            <Nav.Trigger data-testid="last">Last</Nav.Trigger>
          </Nav.Item>
        </Nav.List>
        <Nav.Positioner>
          <Nav.Viewport>
            <Show when={data()}>
              <Nav.Content value={data()!.value} data-testid="panel">
                <Nav.Link href="#item" data-testid="item-link">
                  Item link
                </Nav.Link>
              </Nav.Content>
            </Show>
            <Nav.Content value="last">
              <Nav.Link href="#last" data-testid="last-link">
                Last link
              </Nav.Link>
            </Nav.Content>
          </Nav.Viewport>
        </Nav.Positioner>
      </Nav>
    </>
  ))
  flush()
  return { setData, change, bump: () => setCount((n) => n + 1) }
}

test.each([undefined, 'item', 'last'])(
  'clearing a Show around an item with %s open keeps updates running',
  async (open) => {
    const { setData, bump } = mount()
    if (open) await attempt(() => get(open).click())
    for (const count of ['1', '2']) {
      await attempt(() => setData(undefined))
      await attempt(bump)
      expect(errors).toEqual([])
      expect(get('item')).toBeNull()
      expect(get('count')).toHaveTextContent(count)
      if (get('last').getAttribute('aria-expanded') === 'false')
        await attempt(() => get('last').click())
      returnsTo('last-link', 'last')
      await attempt(() => setData({ value: 'item' }))
      expect(errors).toEqual([])
      expect(get('item')).not.toBeNull()
    }
  }
)

test('a live value moves the trigger and panel together without remounting', async () => {
  const { setData, change } = mount()
  const [item, panel] = [get('item'), get('panel')]
  await attempt(() => setData({ value: 'renamed' }))
  await attempt(() => item.click())
  expect(change).toHaveBeenLastCalledWith('renamed')
  expect(panel).not.toHaveAttribute('hidden')
  expect(panel).toHaveAttribute('aria-labelledby', item.id)
  returnsTo('item-link', 'item')
  expect([get('item'), get('panel')]).toEqual([item, panel])
  expect(errors).toEqual([])
})

test('delayed hover uses the current value and disabled state', async () => {
  vi.useFakeTimers()
  const { setData, change } = mount({ value: 'item', disabled: true })
  const hover = () => {
    const event = new Event('pointerenter')
    Object.defineProperty(event, 'pointerType', { value: 'mouse' })
    get('item').dispatchEvent(event)
    flush()
  }
  await attempt(() => setData({ value: 'renamed', disabled: false }))
  hover()
  await attempt(() => setData({ value: 'renamed', disabled: true }))
  vi.advanceTimersByTime(101)
  expect(change).not.toHaveBeenCalled()
  await attempt(() => setData({ value: 'renamed' }))
  hover()
  vi.advanceTimersByTime(101)
  flush()
  expect(change).toHaveBeenCalledExactlyOnceWith('renamed')
})

test('a panel inside its item follows the item value', async () => {
  const [value, setValue] = createSignal('a')
  render(() => (
    <Nav>
      <Nav.List>
        <Nav.Item value={value()}>
          <Nav.Trigger data-testid="item">Item</Nav.Trigger>
          <Nav.Content>
            <Nav.Link href="#item" data-testid="item-link">
              Link
            </Nav.Link>
          </Nav.Content>
        </Nav.Item>
      </Nav.List>
    </Nav>
  ))
  flush()
  await attempt(() => setValue('b'))
  get('item').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
  )
  flush()
  expect(get('item-link')).toHaveFocus()
})

test('a replacement item with the same value survives cleanup of the one it replaced', async () => {
  const [first, setFirst] = createSignal(true)
  render(() => (
    <Nav defaultValue="same">
      <Nav.List>
        <Switch>
          <Match when={first()}>
            <Nav.Item value="same">
              <Nav.Trigger>Old</Nav.Trigger>
            </Nav.Item>
          </Match>
          <Match when={!first()}>
            <Nav.Item value="same">
              <Nav.Trigger data-testid="new">New</Nav.Trigger>
            </Nav.Item>
          </Match>
        </Switch>
      </Nav.List>
      <Nav.Positioner>
        <Nav.Viewport>
          <Switch>
            <Match when={first()}>
              <Nav.Content value="same">Old</Nav.Content>
            </Match>
            <Match when={!first()}>
              <Nav.Content value="same">
                <Nav.Link href="#new" data-testid="new-link">
                  New link
                </Nav.Link>
              </Nav.Content>
            </Match>
          </Switch>
        </Nav.Viewport>
      </Nav.Positioner>
    </Nav>
  ))
  flush()
  await attempt(() => setFirst(false))
  expect(errors).toEqual([])
  returnsTo('new-link', 'new')
})

test.each([undefined, 'a'])(
  'a late panel takes its trigger ID without rerunning its own effect with %s open',
  async (open) => {
    // EFFECT_WRITES_OWN_SOURCE comes from Solid's attribution engine, so this test turns it on.
    onTestFinished(attribution.enable({ log: false }))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const capture = OBSERVE!.diagnostics.capture()
    onTestFinished(() => void capture.stop())
    const [shown, setShown] = createSignal(false)
    render(() => (
      <Nav defaultValue={open}>
        <Nav.List>
          <Nav.Item value="a">
            <Nav.Trigger id="author-trigger" data-testid="item">
              Item
            </Nav.Trigger>
            <Nav.Positioner>
              <Show when={shown()}>
                <Nav.Content data-testid="panel">
                  <Nav.Link href="#item" data-testid="item-link">
                    Link
                  </Nav.Link>
                </Nav.Content>
              </Show>
            </Nav.Positioner>
          </Nav.Item>
        </Nav.List>
      </Nav>
    ))
    flush()
    await attempt(() => setShown(true))
    expect(get('panel')).toHaveAttribute('aria-labelledby', 'author-trigger')
    expect(capture.events.map((event) => event.code)).not.toContain('EFFECT_WRITES_OWN_SOURCE')
    if (!open) await attempt(() => get('item').click())
    returnsTo('item-link', 'item')
    expect(errors).toEqual([])
  }
)
