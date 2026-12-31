import { expect, test } from 'vitest'
import { indexBy } from './index-by'

test('keeps the first item for a duplicate key and reads each key once', () => {
  const first = { id: 'a' }
  const second = { id: 'b' }
  let reads = 0
  const index = indexBy([first, second, { id: 'a' }], (item) => {
    reads++
    return item.id
  })
  expect(index.get('a')).toBe(first)
  expect(index.get('b')).toBe(second)
  expect(index.get('missing')).toBeUndefined()
  expect(index.size).toBe(2)
  expect(reads).toBe(3)
})
