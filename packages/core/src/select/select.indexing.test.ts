import { describe, expect, test, vi } from 'vitest'
import { select, type SelectOptions } from './select'

/** Counts item value reads while building a snapshot, optionally with every item part. */
function valueReads(size: number, renderItems: boolean, options: Partial<SelectOptions> = {}) {
  let reads = 0
  const values = Array.from({ length: size }, (_, index) => `v${index}`)
  const items = values.map((value, index) => ({
    get value() {
      reads++
      return value
    },
    label: `Item ${index}`,
  }))
  const engine = select({ items, open: true, ...options })
  if (renderItems) for (const value of values) engine.parts.item(value)
  return reads
}
function click(engine: ReturnType<typeof select>, value: string) {
  engine.parts
    .item(value)
    .on.click?.({ defaultPrevented: false } as PointerEvent & { currentTarget: HTMLDivElement })
}

describe('select indexing', () => {
  test('reads grow linearly when every item part is built', () => {
    const reads = [100, 200, 400].map((size) => valueReads(size, true))
    expect(reads[0]).toBeGreaterThan(0)
    // Quadratic growth would make the second step four times the first.
    expect(reads[2]! - reads[1]!).toBe(2 * (reads[1]! - reads[0]!))
  })

  test('item parts add no value reads', () => {
    expect(valueReads(200, true)).toBe(valueReads(200, false))
  })

  test('disabled and unknown values stay blocked, including a selected disabled value', () => {
    const change = vi.fn()
    const active = vi.fn()
    const engine = select({
      open: true,
      value: 'b',
      items: [
        { value: 'a', label: 'Apple' },
        { value: 'b', label: 'Banana', disabled: true },
        { value: 'c', label: 'Cherry' },
      ],
      onValueChange: change,
      onActiveChange: active,
    })
    expect(engine.state.activeValue).toBe('a')
    expect(engine.state.selectedItem?.label).toBe('Banana')
    expect(engine.parts.item('b').attrs).toMatchObject({
      'aria-selected': 'true',
      'aria-disabled': 'true',
      'data-state': 'checked',
    })
    expect(engine.parts.item('missing').attrs['aria-disabled']).toBe('true')
    click(engine, 'b')
    click(engine, 'missing')
    expect(change).not.toHaveBeenCalled()
    click(engine, 'c')
    expect(change).toHaveBeenCalledExactlyOnceWith('c')
  })

  test('the active value falls back to the committed value, then the first enabled item', () => {
    const items = [
      { value: 'a', label: 'Apple', disabled: true },
      { value: 'b', label: 'Banana' },
      { value: 'c', label: 'Cherry' },
    ]
    expect(select({ items, value: 'b', activeValue: 'c' }).state.activeValue).toBe('c')
    expect(select({ items, value: 'c', activeValue: 'a' }).state.activeValue).toBe('c')
    expect(select({ items, value: 'missing' }).state.activeValue).toBe('b')
    expect(select({ items }).state.activeValue).toBe('b')
    expect(select({ items: [], value: 'b' }).state.activeValue).toBeUndefined()
  })

  test('a duplicate value is enabled when any of its items is enabled', () => {
    const engine = select({
      items: [
        { value: 'a', label: 'First', disabled: true },
        { value: 'a', label: 'Second' },
      ],
    })
    expect(engine.parts.item('a').attrs['aria-disabled']).toBeUndefined()
  })

  test('a replacement snapshot uses its own items', () => {
    const before = select({ items: [{ value: 'a', label: 'Apple' }] })
    const after = select({
      items: [
        { value: 'a', label: 'Apple', disabled: true },
        { value: 'b', label: 'Banana' },
      ],
    })
    expect(before.parts.item('a').attrs['aria-disabled']).toBeUndefined()
    expect(before.parts.item('b').attrs['aria-disabled']).toBe('true')
    expect(after.parts.item('a').attrs['aria-disabled']).toBe('true')
    expect(after.parts.item('b').attrs['aria-disabled']).toBeUndefined()
  })
})
