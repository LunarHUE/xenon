import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { createOrderObserver } from './order-observer'

const observers: { target: Node | undefined; live: boolean }[] = []
const NativeObserver = globalThis.MutationObserver
let dispose = () => {}

beforeEach(() => {
  observers.length = 0
  vi.stubGlobal(
    'MutationObserver',
    class extends NativeObserver {
      record = { target: undefined as Node | undefined, live: false }
      override observe(target: Node, options?: MutationObserverInit) {
        this.record = { target, live: true }
        observers.push(this.record)
        super.observe(target, options)
      }
      override disconnect() {
        this.record.live = false
        super.disconnect()
      }
    }
  )
})
afterEach(() => {
  dispose()
  vi.unstubAllGlobals()
})

const list = () => {
  const root = document.createElement('div')
  root.append(document.createElement('i'), document.createElement('b'))
  return root
}
const move = (root: Element) => root.append(root.firstElementChild!)

function setup(initial?: Element) {
  const refresh = vi.fn()
  const [root, setRoot] = createSignal<Element | undefined>(initial)
  createRoot((stop) => {
    dispose = stop
    createOrderObserver(root, refresh)
  })
  flush()
  return { refresh, setRoot }
}

test('one observer reports a batch of moves at any depth once', async () => {
  const root = list()
  const { refresh } = setup(root)
  expect(refresh).toHaveBeenCalledTimes(1)
  const nested = root.appendChild(list())
  move(root)
  move(nested)
  await Promise.resolve()
  expect(refresh).toHaveBeenCalledTimes(2)
  expect(observers).toHaveLength(1)
})

test('connects to a late root and follows its replacement and removal', async () => {
  const { refresh, setRoot } = setup()
  expect(observers).toEqual([])
  expect(refresh).not.toHaveBeenCalled()

  const [first, second] = [list(), list()]
  setRoot(first)
  flush()
  expect(refresh).toHaveBeenCalledTimes(1)
  setRoot(second)
  flush()
  expect(refresh).toHaveBeenCalledTimes(2)
  expect(observers).toEqual([
    { target: first, live: false },
    { target: second, live: true },
  ])

  move(first)
  await Promise.resolve()
  expect(refresh).toHaveBeenCalledTimes(2)
  move(second)
  await Promise.resolve()
  expect(refresh).toHaveBeenCalledTimes(3)

  setRoot(undefined)
  flush()
  expect(observers.some(({ live }) => live)).toBe(false)
})

test('disposal disconnects and drops a move that was not yet reported', async () => {
  const root = list()
  const { refresh } = setup(root)
  move(root)
  dispose()
  await Promise.resolve()
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(observers).toEqual([{ target: root, live: false }])
})
