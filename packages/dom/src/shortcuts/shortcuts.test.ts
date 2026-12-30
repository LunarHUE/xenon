import { afterEach, expect, test, vi } from 'vitest'
import { registerLayer } from '../layer'
import { registerModal } from '../modal'
import {
  detectShortcutPlatform,
  readKeyboardLayout,
  readShortcutContext,
  watchShortcutContext,
} from './shortcuts'

afterEach(() => {
  document.body.replaceChildren()
})

function node(parent: Element = document.body, tag = 'div') {
  const element = document.createElement(tag)
  parent.append(element)
  return element
}

test('reads focus, the layer stack and the newest modal', () => {
  const popover = node()
  const dialog = node(document.body, 'dialog')
  const button = node(dialog, 'button')
  expect(readShortcutContext(document)).toEqual({ focus: null, layers: [], modal: null })
  const layer = registerLayer(popover)
  const second = registerLayer(dialog)
  const modal = registerModal(dialog, { lockScroll: false })
  button.focus()
  expect(readShortcutContext(document)).toEqual({
    focus: button,
    layers: [popover, dialog],
    modal: dialog,
  })
  modal.dispose()
  second.dispose()
  layer.dispose()
  expect(readShortcutContext(document)).toMatchObject({ layers: [], modal: null })
})

test('reports focus, layer, modal and dialog changes until stopped', async () => {
  const onChange = vi.fn()
  const stop = watchShortcutContext(document, onChange)
  expect(onChange).not.toHaveBeenCalled()
  const button = node(document.body, 'button')
  button.focus()
  expect(onChange).toHaveBeenCalled()
  onChange.mockClear()
  const layer = registerLayer(node())
  layer.dispose()
  expect(onChange).toHaveBeenCalledTimes(2)
  onChange.mockClear()
  const modal = registerModal(node(), { lockScroll: false })
  expect(onChange).toHaveBeenCalled()
  modal.dispose()
  onChange.mockClear()
  node(document.body, 'dialog').setAttribute('open', '')
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(onChange).toHaveBeenCalled()
  stop()
  onChange.mockClear()
  button.blur()
  registerLayer(node()).dispose()
  expect(onChange).not.toHaveBeenCalled()
})

test('an exiting modal gives way to the newest open one and reports the change', () => {
  const outer = node()
  const inner = node(document.body, 'dialog')
  // jsdom has no showModal, so stand in for the native modal state.
  inner.setAttribute('open', '')
  const matches = inner.matches.bind(inner)
  vi.spyOn(inner, 'matches').mockImplementation((value) => value === ':modal' || matches(value))
  const onChange = vi.fn()
  const stop = watchShortcutContext(document, onChange)
  const first = registerModal(outer, { lockScroll: false })
  const second = registerModal(inner, { lockScroll: false })
  expect(readShortcutContext(document).modal).toBe(inner)
  onChange.mockClear()
  second.setExiting(true)
  expect(onChange).toHaveBeenCalledOnce()
  expect(readShortcutContext(document).modal).toBe(outer)
  second.setExiting(true)
  expect(onChange).toHaveBeenCalledOnce()
  first.setExiting(true)
  expect(readShortcutContext(document).modal).toBeNull()
  // Isolation lasts until disposal.
  expect(outer.hasAttribute('inert')).toBe(true)
  second.setExiting(false)
  expect(readShortcutContext(document).modal).toBe(inner)
  second.dispose()
  first.dispose()
  onChange.mockClear()
  second.setExiting(true)
  expect(onChange).not.toHaveBeenCalled()
  stop()
})

test.each([
  ['MacIntel', 'apple'],
  ['iPhone', 'apple'],
  ['Win32', 'other'],
  ['Linux x86_64', 'other'],
])('platform %s is %s', (platform, expected) => {
  const spy = vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)
  expect(detectShortcutPlatform(document)).toBe(expected)
  spy.mockRestore()
})

test('reads the keyboard layout where the browser exposes one', async () => {
  const keyboard = Object.getOwnPropertyDescriptor(navigator, 'keyboard')
  const define = (value: unknown) =>
    Object.defineProperty(navigator, 'keyboard', { configurable: true, value })
  try {
    define(undefined)
    await expect(readKeyboardLayout(document)).resolves.toBeUndefined()
    const layout = new Map([['KeyQ', 'a']])
    define({ getLayoutMap: () => Promise.resolve(layout) })
    await expect(readKeyboardLayout(document)).resolves.toBe(layout)
    define({ getLayoutMap: () => Promise.reject(new DOMException('blocked', 'SecurityError')) })
    await expect(readKeyboardLayout(document)).resolves.toBeUndefined()
  } finally {
    if (keyboard) Object.defineProperty(navigator, 'keyboard', keyboard)
    else delete (navigator as { keyboard?: unknown }).keyboard
  }
})
