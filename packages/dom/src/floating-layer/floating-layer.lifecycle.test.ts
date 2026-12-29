import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createFloatingLayer } from './floating-layer'
import type { FloatingFocusOutsideEvent, FloatingLayerOptions } from './floating-layer'

const cleanup: (() => void)[] = []
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup
    .splice(0)
    .reverse()
    .forEach((dispose) => dispose())
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.useRealTimers()
})
function setup(extra: Partial<FloatingLayerOptions> = {}) {
  const wrapper = document.createElement('div')
  const content = document.createElement('div')
  const inside = document.createElement('button')
  const outside = document.createElement('button')
  content.append(inside)
  wrapper.append(content)
  document.body.append(wrapper, outside)
  // Explicitly exercise the documented fallback rather than emulate native popovers.
  Object.defineProperty(wrapper, 'showPopover', { value: undefined })
  wrapper.setAttribute('popover', 'auto')
  wrapper.style.setProperty('display', 'inline-flex', 'important')
  const onDismiss = vi.fn()
  const options: FloatingLayerOptions = {
    content,
    open: true,
    active: true,
    positioned: true,
    initialFocus: false,
    onDismiss,
    ...extra,
  }
  const controller = createFloatingLayer(wrapper, options)
  cleanup.push(controller.dispose)
  return { wrapper, content, inside, outside, options, controller, onDismiss }
}

test('outside focus waits for dispatch and wrapper cancellation preserves native focus', () => {
  const onFocusOutside = vi.fn((event: FloatingFocusOutsideEvent) => event.preventDefault())
  const s = setup({ onFocusOutside })
  s.outside.focus()
  expect(onFocusOutside).not.toHaveBeenCalled()
  vi.runAllTimers()
  expect(onFocusOutside).toHaveBeenCalledTimes(1)
  expect(onFocusOutside.mock.calls[0]![0].defaultPrevented).toBe(true)
  expect(onFocusOutside.mock.calls[0]![0].originalEvent.defaultPrevented).toBe(false)
  expect(document.activeElement).toBe(s.outside)
  expect(s.onDismiss).not.toHaveBeenCalled()
})

test('focus returning inside before the timer suppresses the outside request', () => {
  const onFocusOutside = vi.fn()
  const s = setup({ onFocusOutside })
  s.outside.focus()
  s.inside.focus()
  vi.runAllTimers()
  expect(onFocusOutside).not.toHaveBeenCalled()
  expect(s.onDismiss).not.toHaveBeenCalled()
})

test.each(['update', 'deactivate', 'dispose'] as const)(
  '%s invalidates a queued outside-focus request',
  (action) => {
    const onFocusOutside = vi.fn()
    const s = setup({ onFocusOutside })
    s.outside.focus()
    if (action === 'dispose') s.controller.dispose()
    else s.controller.update({ ...s.options, active: action !== 'deactivate' })
    vi.runAllTimers()
    expect(onFocusOutside).not.toHaveBeenCalled()
    expect(s.onDismiss).not.toHaveBeenCalled()
  }
)

test('pointer cancellation suppresses focus dismissal through dispatch then releases the gate', () => {
  const s = setup()
  document.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  s.outside.focus()
  document.dispatchEvent(new Event('pointercancel', { bubbles: true }))
  s.inside.focus()
  s.outside.focus()
  vi.runAllTimers()
  expect(s.onDismiss).not.toHaveBeenCalled()
  s.inside.focus()
  s.outside.focus()
  vi.runAllTimers()
  expect(s.onDismiss).toHaveBeenCalledExactlyOnceWith('focus-outside')
})

test('only the top floating layer can request outside-focus dismissal', () => {
  const lower = setup()
  const upper = setup()
  lower.outside.focus()
  vi.runAllTimers()
  expect(lower.onDismiss).not.toHaveBeenCalled()
  expect(upper.onDismiss).toHaveBeenCalledExactlyOnceWith('focus-outside')
})

test('fallback disposal restores exact hosting attributes and cannot be reopened by stale updates', () => {
  const s = setup({ positioned: false })
  expect(s.wrapper.style.display).toBe('block')
  s.controller.update({ ...s.options, active: false })
  expect(s.controller.layer).toBeUndefined()
  expect(s.wrapper.style.display).toBe('none')
  s.controller.update(s.options)
  expect(s.controller.isShown()).toBe(true)
  s.controller.dispose()
  s.controller.dispose()
  s.controller.update(s.options)
  expect(s.controller.isShown()).toBe(false)
  expect(s.controller.layer).toBeUndefined()
  expect(s.wrapper.getAttribute('popover')).toBe('auto')
  expect(s.wrapper.style.display).toBe('inline-flex')
  expect(s.wrapper.style.getPropertyPriority('display')).toBe('important')
  expect(s.wrapper.isConnected).toBe(true)
})

/** Adds a return target, and the layout boxes jsdom lacks so that it counts as focusable. */
function setupTrigger() {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    { width: 10, height: 10 },
  ] as unknown as DOMRectList)
  const trigger = document.createElement('button')
  document.body.append(trigger)
  return { trigger, ...setup({ trigger }) }
}

test.each(['focus', 'pointer press'] as const)(
  'a refused outside-focus request restores focus after a %s returns inside',
  (path) => {
    const { trigger, ...s } = setupTrigger()
    s.outside.focus()
    vi.runAllTimers()
    expect(s.onDismiss).toHaveBeenCalledExactlyOnceWith('focus-outside')
    if (path === 'focus') s.inside.focus()
    else {
      // WebKit drops focus to the body when a button is pressed.
      s.inside.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }))
      s.outside.blur()
    }
    s.controller.update({ ...s.options, open: false, active: false })
    expect(document.activeElement).toBe(trigger)
  }
)

test('an accepted outside-focus request never restores focus while exiting', () => {
  const s = setupTrigger()
  s.outside.focus()
  vi.runAllTimers()
  s.controller.update({ ...s.options, open: false })
  s.inside.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }))
  s.outside.blur()
  s.controller.update({ ...s.options, open: false, active: false })
  expect(document.activeElement).toBe(document.body)
})

/** jsdom does not lay out elements, so nothing would count as focusable. */
function layOutElements() {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    { width: 10, height: 10 },
  ] as unknown as DOMRectList)
}

test.each([
  ['the first tab stop', false],
  ['its initialFocus', true],
])('reopening a nonmodal layer during its exit focuses %s', (_, explicit) => {
  layOutElements()
  const second = document.createElement('input')
  const m = setup()
  m.content.append(second)
  const next = { ...m.options, initialFocus: explicit ? second : undefined }
  m.controller.update({ ...next, open: false })
  m.outside.focus()
  m.controller.update(next)
  expect(document.activeElement).toBe(explicit ? second : m.inside)

  // Only the reopening places focus. Later updates leave it where the user put it.
  m.outside.focus()
  m.controller.update({ ...next })
  expect(document.activeElement).toBe(m.outside)
})

test('a layer reopened during its exit waits for positioning to place focus', () => {
  layOutElements()
  const m = setup()
  const next = { ...m.options, initialFocus: undefined }
  m.controller.update({ ...next, open: false })
  m.outside.focus()
  m.controller.update({ ...next, positioned: false })
  expect(document.activeElement).toBe(m.outside)
  m.controller.update(next)
  expect(document.activeElement).toBe(m.inside)
})

test('initialFocus=false leaves focus alone when a layer reopens during its exit', () => {
  layOutElements()
  const m = setup()
  m.controller.update({ ...m.options, open: false })
  m.outside.focus()
  m.controller.update(m.options)
  expect(document.activeElement).toBe(m.outside)
})

test('closing a nonmodal layer returns focus before its exit ends, and only once', () => {
  const { trigger, ...s } = setupTrigger()
  s.inside.focus()
  s.controller.update({ ...s.options, open: false })
  expect(document.activeElement).toBe(trigger)
  expect(s.controller.isShown()).toBe(true)
  trigger.blur()
  s.controller.update({ ...s.options, open: false, active: false })
  expect(document.activeElement).toBe(document.body)
})

test('closing a modal layer returns focus only when its exit ends', () => {
  const { trigger, ...s } = setupTrigger()
  const options = { ...s.options, modal: true }
  s.controller.update(options)
  s.inside.focus()
  s.controller.update({ ...options, open: false })
  expect(document.activeElement).toBe(s.inside)
  s.controller.update({ ...options, open: false, active: false })
  expect(document.activeElement).toBe(trigger)
})

test.each(['parent', 'child'] as const)(
  'closing nested layers together, %s first, returns focus to the outer trigger',
  (first) => {
    const { trigger, ...parent } = setupTrigger()
    const child = setup({ trigger: parent.inside, parent: parent.controller.layer })
    child.inside.focus()
    const order = first === 'parent' ? [parent, child] : [child, parent]
    for (const layer of order) layer.controller.update({ ...layer.options, open: false })
    expect(document.activeElement).toBe(trigger)
  }
)
