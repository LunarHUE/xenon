import { describe, expect, test, vi } from 'vitest'
import { combobox, type ComboboxOptions } from './combobox'

/** Counts item value reads while building a snapshot, optionally with every item part. */
function valueReads(size: number, renderItems: boolean, options: Partial<ComboboxOptions> = {}) {
  let reads = 0
  const values = Array.from({ length: size }, (_, index) => `v${index}`)
  const items = values.map((value, index) => ({
    get value() {
      reads++
      return value
    },
    label: `Item ${index}`,
    disabled: index % 3 === 0,
  }))
  const engine = combobox({ id: 'x', items, inputValue: '', open: true, ...options })
  if (renderItems) for (const value of values) engine.parts.item(value)
  return reads
}

describe('combobox indexing', () => {
  test.each<[string, Partial<ComboboxOptions>]>([
    ['closed', { open: false }],
    ['open', {}],
    ['filtered', { inputValue: 'item' }],
    ['highlighted', { activeValue: 'v1' }],
  ])('%s snapshot reads grow linearly', (_name, options) => {
    for (const renderItems of [false, true]) {
      const reads = [100, 200, 400].map((size) => valueReads(size, renderItems, options))
      expect(reads[0]).toBeGreaterThan(0)
      // Equal steps per added item: quadratic growth would make the second step four times the first.
      expect(reads[2]! - reads[1]!).toBe(2 * (reads[1]! - reads[0]!))
    }
  })

  test('item parts add no value reads', () => {
    expect(valueReads(200, true)).toBe(valueReads(200, false))
  })

  test('disabled, filtered out and unknown values stay blocked', () => {
    const change = vi.fn()
    const engine = combobox({
      id: 'x',
      open: true,
      inputValue: 'ap',
      items: [
        { value: 'a', label: 'Apple' },
        { value: 'b', label: 'Apricot', disabled: true },
        { value: 'c', label: 'Cherry' },
      ],
      onValueChange: change,
    })
    const click = (value: string) =>
      engine.parts
        .item(value)
        .on.click?.({ defaultPrevented: false } as PointerEvent & { currentTarget: HTMLDivElement })
    for (const value of ['b', 'c', 'missing']) {
      expect(engine.parts.item(value).attrs['aria-disabled']).toBe('true')
      click(value)
    }
    expect(engine.parts.item('b').attrs.hidden).toBeUndefined()
    expect(engine.parts.item('c').attrs.hidden).toBe(true)
    expect(engine.parts.item('missing').attrs.hidden).toBe(true)
    expect(change).not.toHaveBeenCalled()
    click('a')
    expect(change).toHaveBeenCalledExactlyOnceWith('a')
  })

  test('the first item wins a duplicate value', () => {
    const engine = combobox({
      id: 'x',
      open: true,
      inputValue: '',
      activeValue: 'a',
      items: [
        { value: 'a', label: 'First', disabled: true },
        { value: 'a', label: 'Second' },
      ],
    })
    expect(engine.parts.item('a').attrs['aria-disabled']).toBe('true')
    expect(engine.state.activeValue).toBeUndefined()
  })

  test('a replacement snapshot uses its own items', () => {
    const before = combobox({ id: 'x', inputValue: '', items: [{ value: 'a', label: 'Apple' }] })
    const after = combobox({
      id: 'x',
      inputValue: '',
      items: [
        { value: 'a', label: 'Apple', disabled: true },
        { value: 'b', label: 'Banana' },
      ],
    })
    expect(before.parts.item('a').attrs['aria-disabled']).toBeUndefined()
    expect(before.parts.item('b').attrs.hidden).toBe(true)
    expect(after.parts.item('a').attrs['aria-disabled']).toBe('true')
    expect(after.parts.item('b').attrs.hidden).toBeUndefined()
  })
})
