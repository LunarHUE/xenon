import { afterEach, expect, test, vi } from 'vitest'
import { createHoverIntent } from './hover-intent'

const cleanup: (() => void)[] = []
afterEach(() => {
  cleanup.splice(0).forEach((dispose) => dispose())
  document.body.replaceChildren()
})
/** Two triggers and one content region, all in the given document. */
function setup(owner = document) {
  const trigger = owner.createElement('button')
  const second = owner.createElement('button')
  const content = owner.createElement('div')
  owner.body.append(trigger, second, content)
  let open = false
  const onOpen = vi.fn(() => {
    open = true
  })
  const intent = createHoverIntent({
    trigger: () => trigger,
    triggers: () => [trigger, second],
    content: () => content,
    open: () => open,
    disabled: () => false,
    openDelay: () => 0,
    closeDelay: () => 0,
    hoverable: () => true,
    onOpen,
    onClose: () => {
      open = false
    },
  })
  cleanup.push(intent.dispose)
  const focusIn = (node: HTMLElement) =>
    intent.focusIn({
      currentTarget: node,
      target: node,
      relatedTarget: null,
      defaultPrevented: false,
    } as unknown as FocusEvent)
  return { trigger, second, content, focusIn, onOpen }
}
const press = () => document.dispatchEvent(new Event('pointerdown'))
const key = (init: KeyboardEventInit = { key: 'Tab' }) =>
  document.dispatchEvent(new KeyboardEvent('keydown', init))

test('focus after a pointer press stays closed, even for an intent created after the press', () => {
  press()
  const s = setup()
  s.focusIn(s.trigger)
  expect(s.onOpen).not.toHaveBeenCalled()
  key()
  s.focusIn(s.trigger)
  expect(s.onOpen).toHaveBeenCalledExactlyOnceWith(s.trigger, 'focus')
})

test('a shortcut with a modifier does not turn pointer focus into keyboard focus', () => {
  press()
  key({ key: 'Tab', altKey: true })
  const s = setup()
  s.focusIn(s.trigger)
  expect(s.onOpen).not.toHaveBeenCalled()
})

test('focus held by content moves to another trigger after a pointer press', () => {
  press()
  const s = setup()
  s.focusIn(s.content)
  expect(s.onOpen).not.toHaveBeenCalled()
  s.focusIn(s.second)
  expect(s.onOpen).toHaveBeenCalledExactlyOnceWith(s.second, 'focus')
})

const selectorResults: [string, () => boolean, number][] = [
  ['matches', () => true, 1],
  ['does not match', () => false, 0],
  [
    'is unsupported',
    () => {
      throw new SyntaxError('unknown pseudo-class')
    },
    1,
  ],
]
test.each(selectorResults)(
  'in a document without recorded input, focus follows :focus-visible when it %s',
  (_, matches, calls) => {
    press()
    const s = setup(document.implementation.createHTMLDocument())
    const query = vi.spyOn(s.trigger, 'matches').mockImplementation(matches)
    s.focusIn(s.trigger)
    expect(query).toHaveBeenCalledExactlyOnceWith(':focus-visible')
    expect(s.onOpen).toHaveBeenCalledTimes(calls)
  }
)
