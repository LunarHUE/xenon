import solid from '@solidjs/vite-plugin'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { getListboxItemId } from '@xenon-ui/core/listbox'
import type { CompoundListboxCase } from './ssr-fixture'

let server: ViteDevServer
let fixture: {
  renderListbox(): string
  renderCompoundListbox(name: CompoundListboxCase): string
  renderStreamedListbox(): Promise<string>
  renderCheckboxGroup(): string
  renderSelect(): string
  renderCombobox(): string
  renderPopupCombobox(): string
}
beforeAll(async () => {
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    appType: 'custom',
    plugins: [solid({ ssr: true, refresh: false })],
    server: { middlewareMode: true, hmr: false, ws: false },
  })
  fixture = (await server.ssrLoadModule('/src/listbox/ssr-fixture.tsx')) as typeof fixture
})
afterAll(async () => {
  await server?.close()
})
test('SSR preserves custom Listbox base IDs, distinct values, and initial selection', () => {
  const document = new DOMParser().parseFromString(fixture.renderListbox(), 'text/html')
  const root = document.querySelector('[role=listbox]')!
  const options = Array.from(document.querySelectorAll('[role=option]'))
  expect(root.id).toBe('custom-list')
  expect(options.map((option) => option.id)).toEqual([
    getListboxItemId('custom-list', 'a b'),
    getListboxItemId('custom-list', 'a-b'),
  ])
  expect(options[0]!.getAttribute('aria-selected')).toBe('true')
  expect(options[1]!.getAttribute('aria-selected')).toBe('false')
})

/** Collection-dependent attributes of the server-rendered root and its options. */
function describeListbox(html: string) {
  expect(html).not.toContain('xenon-field-')
  const document = new DOMParser().parseFromString(html, 'text/html')
  const root = document.querySelector('[role=listbox]')!
  const options = Array.from(root.querySelectorAll('[role=option]'))
  const values = (selector: string) =>
    options.filter((option) => option.matches(selector)).map((option) => option.textContent)
  return {
    empty: root.hasAttribute('data-empty'),
    rootTabindex: root.getAttribute('tabindex'),
    activeDescendant: root.getAttribute('aria-activedescendant'),
    tabStops: values('[tabindex="0"]'),
    highlighted: values('[data-highlighted]'),
    disabled: values('[aria-disabled=true][data-disabled]'),
  }
}
const compound = {
  empty: false,
  rootTabindex: '-1',
  activeDescendant: null,
  tabStops: ['free'],
  highlighted: ['free'],
  disabled: ['pro'],
}
test.each<[CompoundListboxCase, object]>([
  ['children', compound],
  ['items', compound],
  ['selected', { ...compound, tabStops: ['team'], highlighted: ['team'] }],
  // Options before a disabled selection cannot know it is disabled, so the root is the tab stop.
  ['disabled-selected', { ...compound, rootTabindex: '0', tabStops: [], highlighted: [] }],
  ['nested', compound],
  [
    'virtual-focus',
    {
      ...compound,
      rootTabindex: '0',
      activeDescendant: getListboxItemId('plans', 'free'),
      tabStops: [],
    },
  ],
  ['disabled', { ...compound, tabStops: [], highlighted: [], disabled: ['free', 'pro', 'team'] }],
  ['multiple', { ...compound, tabStops: ['team'], highlighted: ['team'] }],
  ['custom-items', compound],
  // A custom root reads its attributes before its options render.
  ['custom-root', { ...compound, empty: true, rootTabindex: '0' }],
  [
    'empty',
    { ...compound, empty: true, rootTabindex: '0', tabStops: [], highlighted: [], disabled: [] },
  ],
])('SSR Listbox describes its rendered options: %s', (name, expected) => {
  expect(describeListbox(fixture.renderCompoundListbox(name))).toEqual(expected)
})
test('SSR Listbox describes options streamed from a suspended boundary', async () => {
  const html = await fixture.renderStreamedListbox()
  for (const value of ['trial', 'late']) expect(html).toContain(`data-value="${value}"`)
  expect(describeListbox(html)).toEqual({
    ...compound,
    tabStops: ['trial'],
    highlighted: ['trial'],
  })
})
test('SSR resolves CheckboxGroup custom label and description associations before hydration', () => {
  const document = new DOMParser().parseFromString(fixture.renderCheckboxGroup(), 'text/html')
  const root = document.querySelector('[aria-labelledby="custom-label"]')!
  expect(root.getAttribute('role')).toBe('group')
  expect(root.getAttribute('aria-describedby')).toBe('custom-description custom-error')
  const apple = document.querySelector('input[value=a]')!
  expect(apple.hasAttribute('checked')).toBe(true)
  expect(apple.getAttribute('aria-describedby')).toBe('custom-description custom-error')
  const label = Array.from(document.querySelectorAll('label')).find(
    (label) => label.textContent === 'Apple'
  )!
  expect(label.htmlFor).toBe(apple.id)
  expect(apple.id).not.toBe('')
  for (const token of root.getAttribute('aria-describedby')!.split(' '))
    expect(document.getElementById(token)).not.toBeNull()
})

test('SSR Select preserves initial label, native selection, and custom popup and option associations', () => {
  const document = new DOMParser().parseFromString(fixture.renderSelect(), 'text/html')
  const trigger = document.querySelector('[role=combobox]')!
  expect(trigger.textContent).toBe('Pear')
  expect(trigger.id).toBe('select-trigger')
  expect(trigger.getAttribute('aria-controls')).toBe('select-options')
  expect(trigger.getAttribute('aria-activedescendant')).toBe('selected-pear')
  expect(document.getElementById('select-options')).not.toBeNull()
  expect(document.getElementById('selected-pear')?.getAttribute('aria-selected')).toBe('true')
  expect(document.querySelector('select option[selected]')?.getAttribute('value')).toBe('pear')
})
test('SSR Combobox preserves selected input text, native selection, and custom popup IDs', () => {
  const document = new DOMParser().parseFromString(fixture.renderCombobox(), 'text/html')
  const input = document.querySelector('[role=combobox]')!
  expect(input.getAttribute('value')).toBe('Pear')
  expect(input.id).toBe('combo-input')
  expect(input.getAttribute('aria-controls')).toBe('combo-options')
  expect(document.getElementById('combo-options')).not.toBeNull()
  expect(document.getElementById('combo-pear')?.getAttribute('aria-selected')).toBe('true')
  expect(document.querySelector('select option[selected]')?.getAttribute('value')).toBe('pear')
})

test('SSR popup search separates trigger, search, dialog and listbox associations', () => {
  const document = new DOMParser().parseFromString(fixture.renderPopupCombobox(), 'text/html')
  const trigger = document.getElementById('popup-combo-trigger')!
  const search = document.getElementById('popup-combo-search')!
  expect(trigger.textContent).toBe('Pear')
  expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
  expect(trigger.getAttribute('aria-controls')).toBe('popup-combo-dialog')
  expect(search.getAttribute('aria-controls')).toBe('popup-combo-options')
  expect(search.getAttribute('value')).toBe('')
  expect(document.querySelector('label')?.htmlFor).toBe(trigger.id)
  expect(document.getElementById('popup-combo-dialog')?.getAttribute('role')).toBe('dialog')
  expect(document.getElementById('popup-combo-options')?.getAttribute('role')).toBe('listbox')
  expect(document.querySelector('select option[selected]')?.getAttribute('value')).toBe('pear')
})
