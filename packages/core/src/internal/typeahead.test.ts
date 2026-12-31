import { describe, expect, test, vi } from 'vitest'
import { listbox } from '../listbox/listbox'
import { menu } from '../menu/menu'
import { select } from '../select/select'
import { typeahead } from './typeahead'

const fruit = ['Apple', 'Apricot', 'Avocado', 'Banana']
const find = (
  key: string,
  search: string | undefined,
  current: string | undefined,
  items: readonly string[] = fruit,
  disabled?: (item: string) => boolean
) => typeahead({ items, current, search, key, textValue: (item) => item, disabled })

describe('typeahead', () => {
  test('starts, extends and lowercases the buffer', () => {
    expect(find('B', undefined, 'Apple')).toMatchObject({ search: 'b', match: 'Banana' })
    expect(find('V', 'a', 'Apple')).toMatchObject({ search: 'av', match: 'Avocado' })
  })

  test('repeated letters move on and wrap, while a mixed prefix can stay', () => {
    expect(find('a', '', 'Apple').match).toBe('Apricot')
    expect(find('a', 'a', 'Apricot')).toMatchObject({ search: 'aa', match: 'Avocado' })
    expect(find('a', 'aa', 'Avocado').match).toBe('Apple')
    expect(find('b', '', 'Banana').match).toBe('Banana')
    expect(find('p', 'a', 'Apricot').match).toBe('Apricot')
  })

  test('skips disabled items but still starts from a disabled current item', () => {
    const disabled = (item: string) => item === 'Apricot'
    expect(find('a', '', 'Apple', fruit, disabled).match).toBe('Avocado')
    expect(find('a', '', 'Apricot', fruit, disabled).match).toBe('Avocado')
    expect(find('a', '', 'Apple', fruit, () => true).match).toBeUndefined()
  })

  test('an absent current item starts a letter at the first item and a prefix at the last', () => {
    const items = ['Bar', 'Bat', 'Baz']
    expect(find('b', '', undefined, items).match).toBe('Bar')
    expect(find('a', 'b', undefined, items).match).toBe('Baz')
    expect(find('a', 'b', 'Gone', items).match).toBe('Baz')
  })

  test('trims text, matches inner spaces and never matches a leading space', () => {
    const items = ['  Foo', 'Foo Bar']
    expect(find('f', '', undefined, items).match).toBe('  Foo')
    expect(find(' ', 'foo', '  Foo', items)).toMatchObject({ search: 'foo ', match: 'Foo Bar' })
    expect(find(' ', '', '  Foo', items)).toMatchObject({ search: ' ', match: undefined })
  })

  test('keeps the buffer when nothing matches, text is missing or the list is empty', () => {
    expect(find('x', 'a', 'Apple')).toMatchObject({ search: 'ax', match: undefined })
    expect(find('a', '', undefined, [])).toMatchObject({ search: 'a', match: undefined })
    const result = typeahead({
      items: fruit,
      current: undefined,
      search: '',
      key: 'a',
      textValue: () => undefined,
    })
    expect(result).toMatchObject({ search: 'a', match: undefined })
  })

  test('reads no item until match is read, then each item at most once', () => {
    const textValue = vi.fn((item: string) => item)
    const result = typeahead({ items: fruit, current: 'Apple', search: 'a', key: 'x', textValue })
    expect(result.search).toBe('ax')
    expect(textValue).not.toHaveBeenCalled()
    expect(result.match).toBeUndefined()
    expect(textValue.mock.calls.map(([item]) => item)).toEqual(fruit)
  })
})

function press(key: string) {
  const event = {
    key,
    defaultPrevented: false,
    preventDefault() {
      event.defaultPrevented = true
    },
  }
  return event as KeyboardEvent & { currentTarget: never }
}

describe('typeahead consumers', () => {
  test('Listbox reports the buffer before reading text and moving', () => {
    const log: string[] = []
    const engine = listbox({
      items: ['a', 'b'],
      activeValue: 'a',
      textValue: (value) => (log.push(`text ${value}`), value),
      onSearchChange: (search) => log.push(`search ${search}`),
      onActiveChange: (value) => log.push(`active ${value}`),
    })
    log.length = 0
    const event = press('b')
    engine.parts.root.on.keydown?.(event)
    expect(log).toEqual(['search b', 'text b', 'active b'])
    expect(event.defaultPrevented).toBe(true)
  })

  test('Menu reports the buffer before reading disabled state and text', () => {
    const log: string[] = []
    const part = menu({
      items: ['a', 'b'],
      disabled: (value) => (log.push(`disabled ${value}`), false),
      textValue: (value) => (log.push(`text ${value}`), value),
      onSearchChange: (search) => log.push(`search ${search}`),
      onActiveChange: (value) => log.push(`active ${value}`),
    }).parts.item('a')
    log.length = 0
    part.on.keydown?.(press('b'))
    expect(log).toEqual(['search b', 'disabled b', 'text b', 'active b'])
  })

  test('Menu without textValue consumes the key without a match', () => {
    const active = vi.fn()
    const search = vi.fn()
    const event = press('a')
    menu({ items: ['a', 'ab'], onActiveChange: active, onSearchChange: search })
      .parts.item('a')
      .on.keydown?.(event)
    expect(search).toHaveBeenCalledWith('a')
    expect(active).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)
  })

  test('a leading space never reaches the buffer', () => {
    const search = vi.fn()
    const options = { onSearchChange: search }
    listbox({ ...options, items: ['a'] }).parts.root.on.keydown?.(press(' '))
    select({ ...options, items: [{ value: 'a', label: 'a' }] }).parts.trigger.on.keydown?.(
      press(' ')
    )
    const event = press(' ')
    menu({ ...options, items: ['a'] })
      .parts.item('a')
      .on.keydown?.(event)
    expect(search).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  test('Select starts from the highlight while open and from the value while closed', () => {
    const log: string[] = []
    const options = {
      items: [
        { value: '1', label: 'Bar' },
        { value: '2', label: 'Bat', disabled: true },
        { value: '3', label: 'Baz' },
        { value: '4', label: 'Bee' },
      ],
      value: '1',
      activeValue: '3',
      onSearchChange: (search: string) => log.push(`search ${search}`),
      onActiveChange: (value: string | undefined) => log.push(`active ${value}`),
      onValueChange: (value: string | undefined) => log.push(`value ${value}`),
    }
    select({ ...options, open: true }).parts.trigger.on.keydown?.(press('b'))
    expect(log).toEqual(['search b', 'active 4'])
    log.length = 0
    select(options).parts.trigger.on.keydown?.(press('b'))
    expect(log).toEqual(['search b', 'value 3'])
    log.length = 0
    select({ ...options, search: 'ba' }).parts.trigger.on.keydown?.(press('r'))
    expect(log).toEqual(['search bar'])
  })
})

describe('custom tree navigator prototype', () => {
  interface Node {
    label: string
    expanded?: boolean
    disabled?: boolean
    children?: readonly Node[]
  }
  const visible = (nodes: readonly Node[]): Node[] =>
    nodes.flatMap((node) => [node, ...(node.expanded ? visible(node.children ?? []) : [])])

  function navigator(roots: readonly Node[], active: Node) {
    const state = { active, search: '' }
    return {
      state,
      type(key: string) {
        const result = typeahead({
          items: visible(roots),
          current: state.active,
          search: state.search,
          key,
          textValue: (node) => node.label,
          disabled: (node) => node.disabled ?? false,
        })
        state.search = result.search
        state.active = result.match ?? state.active
      },
    }
  }

  const button: Node = { label: 'Button' }
  const badge: Node = { label: 'Badge', disabled: true }
  const box: Node = { label: 'Box' }
  const build: Node = { label: 'build', children: [{ label: 'bundle.js' }] }
  const source: Node = { label: 'src', expanded: true, children: [button, badge, box] }

  test('cycles through visible nodes across levels and wraps', () => {
    const tree = navigator([source, build], source)
    const visited = ['b', 'b', 'b', 'b'].map((key) => {
      tree.type(key)
      return tree.state.active
    })
    expect(visited).toEqual([button, box, build, button])
  })

  test('narrows by prefix and ignores nodes inside a collapsed parent', () => {
    const tree = navigator([source, build], source)
    for (const key of 'bu') tree.type(key)
    expect(tree.state.active).toBe(button)
    tree.type('n')
    expect(tree.state).toEqual({ active: button, search: 'bun' })

    const expanded = navigator([source, { ...build, expanded: true }], source)
    for (const key of 'bun') expanded.type(key)
    expect(expanded.state.active).toBe(build.children![0])
  })
})
