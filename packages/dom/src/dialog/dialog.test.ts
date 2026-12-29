import { afterEach, expect, test, vi } from 'vitest'

import { createFloatingLayer } from '../floating-layer'
import { createDialogController, type DialogController } from './dialog'

const controllers: DialogController[] = []
function setup(initial = {}) {
  const element = document.createElement('dialog')
  document.body.append(element)
  const showModal = vi.fn(() => element.setAttribute('open', ''))
  const show = vi.fn(() => element.setAttribute('open', ''))
  const close = vi.fn(() => {
    element.removeAttribute('open')
    setTimeout(() => element.dispatchEvent(new Event('close')), 0)
  })
  Object.assign(element, { showModal, show, close })
  const onOpenChange = vi.fn()
  const options = {
    open: true,
    active: true,
    initialFocus: false as const,
    onOpenChange,
    ...initial,
  }
  const controller = createDialogController(element, options)
  controllers.push(controller)
  return { element, controller, options, showModal, show, close, onOpenChange }
}
afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('retains modal presentation and locks until physical exit completes', () => {
  const { controller, element, options, showModal, close } = setup()
  expect(showModal).toHaveBeenCalledTimes(1)
  controller.update({ ...options, open: false })
  expect(element.open).toBe(true)
  expect(document.documentElement.style.overflowY).toBe('hidden')
  expect(close).not.toHaveBeenCalled()
  controller.update({ ...options, open: false, active: false })
  expect(element.open).toBe(false)
  expect(document.documentElement.style.overflowY).toBe('')
})

test('Escape requests controlled closure and ignores further dismissals during exit', () => {
  const { controller, options, element, onOpenChange } = setup()
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  )
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  expect(element.open).toBe(true)
  controller.update({ ...options, open: false })
  element.dispatchEvent(new Event('cancel', { cancelable: true }))
  expect(onOpenChange).toHaveBeenCalledTimes(1)
})

test('native close requests closure and reopens when a controlled parent denies it', () => {
  vi.useFakeTimers()
  const { element, close, onOpenChange, showModal } = setup()
  close()
  vi.runAllTimers()
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  expect(element.open).toBe(true)
  expect(showModal).toHaveBeenCalledTimes(2)
})

test('queued internal close does not dismiss a reopened session', () => {
  vi.useFakeTimers()
  const { controller, options, element, onOpenChange } = setup()
  controller.update({ ...options, open: false, active: false })
  controller.update(options)
  vi.runAllTimers()
  expect(element.open).toBe(true)
  expect(onOpenChange).not.toHaveBeenCalled()
})

test('only the top dialog routes native cancellation and respects author cancellation', () => {
  const lower = setup()
  const upper = setup()
  lower.element.dispatchEvent(new Event('cancel', { cancelable: true }))
  expect(lower.onOpenChange).not.toHaveBeenCalled()
  const canceled = new Event('cancel', { cancelable: true })
  canceled.preventDefault()
  upper.element.dispatchEvent(canceled)
  expect(upper.onOpenChange).not.toHaveBeenCalled()
  upper.element.dispatchEvent(new Event('cancel', { cancelable: true }))
  expect(upper.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
})

test('nonmodal dialogs use show without modal locks', () => {
  const { show, showModal } = setup({ modal: false })
  expect(show).toHaveBeenCalledTimes(1)
  expect(showModal).not.toHaveBeenCalled()
  expect(document.documentElement.style.overflowY).toBe('')
})

test('promotes server rendered open attribute into a native modal session', () => {
  const element = document.createElement('dialog')
  element.open = true
  document.body.append(element)
  const showModal = vi.fn(() => {
    expect(element.open).toBe(false)
    element.open = true
  })
  Object.assign(element, {
    showModal,
    close: () => {
      element.open = false
    },
  })
  controllers.push(
    createDialogController(element, {
      open: true,
      active: true,
      initialFocus: false,
      onOpenChange: vi.fn(),
    })
  )
  expect(showModal).toHaveBeenCalledTimes(1)
})

test('changing modality replaces the native presentation and releases modal locks', () => {
  vi.useFakeTimers()
  const { controller, options, element, show, onOpenChange } = setup()
  controller.update({ ...options, modal: false })
  vi.runAllTimers()
  expect(show).toHaveBeenCalledTimes(1)
  expect(element.open).toBe(true)
  expect(document.documentElement.style.overflowY).toBe('')
  expect(onOpenChange).not.toHaveBeenCalled()
})

test('inner content defines outside gestures independently of the fullscreen native host', async () => {
  const { element, controller, options, onOpenChange } = setup({ active: false })
  const content = document.createElement('div')
  const inside = document.createElement('button')
  const background = document.createElement('div')
  content.append(inside)
  element.append(content, background)
  controller.update({ ...options, active: true, content })
  const gesture = async (target: Element) => {
    for (const type of ['pointerdown', 'pointerup'])
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          composed: true,
          pointerId: 1,
          isPrimary: true,
          button: 0,
        })
      )
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  await gesture(inside)
  expect(onOpenChange).not.toHaveBeenCalled()
  await gesture(background)
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  onOpenChange.mockClear()
  await gesture(element)
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
})

test.each([
  ['the first tab stop', undefined],
  ['its initialFocus', 'second'],
])('reopening a nonmodal dialog during its exit focuses %s', (_, initial) => {
  // jsdom does not lay out elements, so nothing would count as focusable.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    { width: 10, height: 10 },
  ] as unknown as DOMRectList)
  const trigger = document.createElement('button')
  document.body.append(trigger)
  const { element, controller, options, show } = setup({ modal: false })
  const first = document.createElement('input')
  const second = document.createElement('input')
  second.id = 'second'
  element.append(first, second)
  const target = initial ? second : first
  const next = { ...options, modal: false, initialFocus: initial ? second : undefined }
  controller.update({ ...next, open: false })
  trigger.focus()
  controller.update(next)
  expect(document.activeElement).toBe(target)
  expect(show).toHaveBeenCalledTimes(1)

  // Only the reopening places focus. Later updates leave it where the user put it.
  trigger.focus()
  controller.update({ ...next })
  expect(document.activeElement).toBe(trigger)
})

test('initialFocus=false leaves focus alone when a nonmodal dialog reopens during its exit', () => {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    { width: 10, height: 10 },
  ] as unknown as DOMRectList)
  const trigger = document.createElement('button')
  document.body.append(trigger)
  const { element, controller, options } = setup({ modal: false })
  element.append(document.createElement('input'))
  controller.update({ ...options, modal: false, open: false })
  trigger.focus()
  controller.update({ ...options, modal: false })
  expect(document.activeElement).toBe(trigger)
})

/** Opens a floating layer from its own trigger and focuses the action inside it. */
function floating(parent: Element = document.body) {
  const trigger = document.createElement('button')
  const wrapper = document.createElement('div')
  const action = document.createElement('button')
  wrapper.append(action)
  parent.append(trigger, wrapper)
  // jsdom has no layout, which tabbable needs to consider an element visible.
  for (const button of [trigger, action])
    button.getClientRects = () => [new DOMRect(0, 0, 1, 1)] as unknown as DOMRectList
  const layer = createFloatingLayer(wrapper, {
    content: wrapper,
    trigger,
    open: true,
    active: true,
    positioned: true,
    initialFocus: action,
    onDismiss: vi.fn(),
  })
  action.focus()
  return {
    trigger,
    action,
    close(remove = true) {
      layer.dispose()
      if (remove) wrapper.remove()
    },
  }
}

test.each([true, false])(
  'returns focus to the trigger of a floating layer that closed around the opener (removed: %s)',
  (remove) => {
    const popup = floating()
    const { controller, element } = setup()
    element.tabIndex = -1
    element.focus()
    popup.close(remove)
    controller.dispose()
    expect(document.activeElement).toBe(popup.trigger)
  }
)

test('returns focus to the opener while its floating layer is still open', () => {
  const popup = floating()
  const { controller, element } = setup()
  element.tabIndex = -1
  element.focus()
  controller.dispose()
  expect(document.activeElement).toBe(popup.action)
  popup.close()
})

test('follows a closed ancestor dialog to the trigger of its closed floating layer', () => {
  const popup = floating()
  const first = setup()
  first.element.tabIndex = -1
  first.element.focus()
  const second = setup()
  second.element.tabIndex = -1
  second.element.focus()
  popup.close()
  first.controller.dispose()
  first.element.remove()
  second.controller.dispose()
  expect(document.activeElement).toBe(popup.trigger)
})

test('restores focus to the final target, then the opener, then the fallback', () => {
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
  const [final, opener, fallback] = ['final', 'opener', 'fallback'].map((name) => {
    const button = document.createElement('button')
    button.textContent = name
    document.body.append(button)
    return button
  }) as [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement]
  const { controller, options, element } = setup({ active: false, open: false })
  const cycle = (finalFocus?: HTMLElement) => {
    opener.focus()
    const next = { ...options, finalFocus, fallbackFocus: fallback }
    controller.update({ ...next, open: true, active: true })
    element.tabIndex = -1
    element.focus()
    return () => controller.update({ ...next, open: false, active: false })
  }
  cycle(final)()
  expect(document.activeElement).toBe(final)
  cycle()()
  expect(document.activeElement).toBe(opener)
  const close = cycle()
  opener.remove()
  close()
  expect(document.activeElement).toBe(fallback)
})

test.each([
  ['the trigger of a closed floating layer', false],
  ['the fallback when that trigger is gone too', true],
])('returns focus to %s', (_, removed) => {
  const popup = floating()
  const fallback = document.createElement('button')
  fallback.getClientRects = popup.trigger.getClientRects
  document.body.append(fallback)
  const { controller, element } = setup({ fallbackFocus: fallback })
  element.tabIndex = -1
  element.focus()
  popup.close()
  if (removed) popup.trigger.remove()
  controller.dispose()
  expect(document.activeElement).toBe(removed ? fallback : popup.trigger)
})
