import { afterEach, describe, expect, test, vi } from 'vitest'

import { inHostOrder } from './dom-order'

interface Item {
  name: string
  el: Element | null
}
const item = (name: string, parent?: Node): Item => {
  const el = parent ? parent.appendChild(document.createElement('i')) : null
  return { name, el }
}
const names = (items: readonly Item[] | undefined) => items?.map(({ name }) => name).join('')
const order = (items: readonly Item[]) => inHostOrder(items, ({ el }) => el)

/** Also checks that a second pass finds nothing left to move. */
function settled(items: readonly Item[]) {
  const next = order(items)
  if (next) expect(order(next)).toBeUndefined()
  return names(next)
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('inHostOrder', () => {
  test('sorts by document position, including nested hosts', () => {
    const a = item('a', document.body)
    const b = item('b', a.el!)
    const c = item('c', document.body)
    expect(settled([c, b, a])).toBe('abc')
    expect(order([a, b, c])).toBeUndefined()
    expect(order([])).toBeUndefined()
  })

  test('an ordered list costs one comparison per neighbouring pair', () => {
    const items = Array.from({ length: 50 }, (_, index) => item(String(index), document.body))
    const compare = vi.spyOn(Node.prototype, 'compareDocumentPosition')
    expect(order(items)).toBeUndefined()
    expect(compare).toHaveBeenCalledTimes(49)
  })

  test('items sharing a host keep their order', () => {
    const a = item('a', document.body)
    const b = item('b', document.body)
    const twin = { name: 'B', el: b.el }
    expect(settled([b, twin, a])).toBe('abB')
    expect(settled([twin, b, a])).toBe('aBb')
  })

  test('an item without a host keeps its index while the others sort around it', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => item(name, document.body)) as [Item, Item, Item]
    const [x, y] = [item('x'), item('y')]
    expect(settled([c, x, a])).toBe('axc')
    expect(settled([x, c, y, a, b])).toBe('xaybc')
    expect(order([a, x, y, b, c])).toBeUndefined()
    expect(order([x, y])).toBeUndefined()
  })

  test('disconnected hosts are placed like missing ones', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => item(name, document.body)) as [Item, Item, Item]
    const gone = item('g', document.createElement('div'))
    expect(settled([gone, c, a, b])).toBe('gabc')
    expect(settled([c, gone, a, b])).toBe('agbc')
    expect(order([a, gone, b, c])).toBeUndefined()
  })

  test('a wholly detached collection still sorts, and the first host picks between trees', () => {
    const [left, right] = [document.createElement('div'), document.createElement('div')]
    const [a, b] = [item('a', left), item('b', left)]
    const [y, z] = [item('y', right), item('z', right)]
    expect(settled([b, a])).toBe('ab')
    expect(settled([b, z, y, a])).toBe('azyb')
  })

  test('a separate shadow tree does not break the order around it', () => {
    const [a, b] = [item('a', document.body), item('b', document.body)]
    const shadow = document.body
      .appendChild(document.createElement('div'))
      .attachShadow({ mode: 'open' })
    const s = item('s', shadow)
    expect(settled([b, s, a])).toBe('asb')
    const t = item('t', shadow)
    expect(settled([t, s])).toBe('st')
  })
})
