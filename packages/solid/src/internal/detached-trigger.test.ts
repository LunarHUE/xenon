import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { appendServerHtml, loadHydrationFixture } from '../../vitest-hydration'
import type { CaseProps, Composition } from './detached-trigger-fixture'

type Fixture = typeof import('./detached-trigger-fixture')

const families = [
  'Dialog',
  'AlertDialog',
  'Drawer',
  'Popover',
  'HoverCard',
  'Menu',
  'Tooltip',
] as const

const compositions: Composition[] = [
  'element',
  'call',
  'conditional',
  'show',
  'loading',
  'suspended',
]

let server: Fixture
let createClient: () => Fixture
let dispose: (() => void) | undefined
const diagnostics: string[] = []

beforeAll(async () => {
  ;({ server, createClient } = await loadHydrationFixture<Fixture>(
    './src/internal/detached-trigger-fixture.tsx'
  ))
}, 180_000)
beforeEach(() => {
  diagnostics.length = 0
  for (const method of ['warn', 'error'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void diagnostics.push(args.join(' ')))
})
afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, '_$HY')
  vi.restoreAllMocks()
})

const view = (props: CaseProps) => () => server.DetachedTrigger(props)
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')
/** The state and associations a trigger exposes to assistive technology and styles. */
const state = (root: ParentNode, id = 'trigger') => {
  const trigger = root.querySelector(`#${id}`)!
  return Object.fromEntries(
    ['data-state', 'aria-expanded', 'aria-controls', 'aria-describedby', 'aria-haspopup'].map(
      (name) => [name, trigger.getAttribute(name)]
    )
  )
}

describe.each(families)('%s', (family) => {
  const dialog = family === 'Dialog' || family === 'AlertDialog' || family === 'Drawer'
  const expected = {
    'data-state': 'open',
    'aria-expanded': family === 'Tooltip' ? null : 'true',
    'aria-controls': family === 'Tooltip' ? null : 'content',
    'aria-describedby': family === 'Tooltip' ? 'help content' : 'help',
    'aria-haspopup': family === 'Tooltip' ? null : family === 'Menu' ? 'menu' : 'dialog',
  }
  const closed = {
    ...expected,
    'aria-expanded': family === 'Tooltip' ? null : 'false',
    // Dialog and Popover triggers share the root's state hook, and Dialog triggers
    // always reference their content.
    'data-state': dialog || family === 'Popover' ? 'open' : 'closed',
    'aria-controls': dialog ? 'content' : null,
    'aria-describedby': 'help',
  }

  test.each(['defaultOpen', 'open', 'closed'] as const)(
    'SSR renders the state of a detached trigger (%s)',
    async (visibility) => {
      const attributes = visibility === 'closed' ? { ...closed, 'data-state': 'closed' } : expected
      for (const placement of ['before', 'after'] as const) {
        const render = view({ family, placement, visibility })
        for (const html of [server.renderToString(render), await server.renderToStream(render)]) {
          expect(html, placement).not.toContain('xenon-field-')
          expect(state(parse(html)), placement).toEqual(attributes)
        }
      }
      expect(diagnostics).toEqual([])
    }
  )

  test.each(compositions)(
    'SSR never exposes a marker or drops an author reference (%s)',
    async (composition) => {
      for (const placement of ['inline', 'before', 'after', 'inside', 'nested'] as const) {
        for (const visibility of ['closed', 'defaultOpen'] as const) {
          const own = visibility === 'closed' ? { ...closed, 'data-state': 'closed' } : expected
          const cases = [
            [{}, own],
            [{ controls: 'mine' }, { ...own, 'aria-controls': 'mine' }],
            [
              { bare: true },
              {
                ...own,
                'aria-describedby': own['aria-describedby'].replace(/^help ?/, '') || null,
              },
            ],
          ] as const
          for (const [author, attributes] of cases) {
            const render = view({ family, placement, visibility, composition, ...author })
            const pages = [await server.renderToStream(render)]
            // Only the stream renderer waits for suspended content.
            if (composition !== 'suspended') pages.push(server.renderToString(render))
            for (const html of pages) {
              const label = JSON.stringify({ placement, visibility, author })
              expect(html, label).not.toContain('xenon-field-')
              const root = document.body.appendChild(document.createElement('div'))
              appendServerHtml(root, server.generateHydrationScript() + html)
              expect(state(root), label).toEqual(attributes)
              root.remove()
              Reflect.deleteProperty(globalThis, '_$HY')
            }
          }
        }
      }
      expect(diagnostics).toEqual([])
    }
  )

  test.each(compositions)(
    'hydration keeps the author references of a closed trigger (%s)',
    async (composition) => {
      for (const placement of ['before', 'after'] as const) {
        for (const controls of [undefined, 'mine']) {
          const props: CaseProps = {
            family,
            placement,
            visibility: 'closed',
            composition,
            controls,
          }
          const attributes = {
            ...closed,
            'data-state': 'closed',
            'aria-controls': controls ?? closed['aria-controls'],
          }
          const root = document.body.appendChild(document.createElement('div'))
          const html = await server.renderToStream(view(props))
          appendServerHtml(root, server.generateHydrationScript() + html)
          expect(state(root), placement).toEqual(attributes)
          const trigger = root.querySelector('#trigger')
          const client = createClient()
          dispose = client.hydrate(() => client.DetachedTrigger(props), root)
          client.flush()
          await new Promise((resolve) => setTimeout(resolve, 5))
          expect(root.querySelector('#trigger'), placement).toBe(trigger)
          expect(state(root), placement).toEqual(attributes)
          expect(root.innerHTML, placement).not.toContain('xenon-field-')
          dispose()
          dispose = undefined
          root.remove()
          Reflect.deleteProperty(globalThis, '_$HY')
        }
      }
      expect(diagnostics).toEqual([])
    }
  )

  test('SSR references generated Content IDs', () => {
    for (const placement of ['inline', 'before', 'after'] as const) {
      const document = parse(
        server.renderToString(
          view({ family, placement, visibility: 'defaultOpen', generated: true })
        )
      )
      const id = document.querySelector('[data-content]')!.id
      const { 'aria-controls': controls, 'aria-describedby': described } = state(document)
      expect(family === 'Tooltip' ? described : controls).toBe(
        family === 'Tooltip' ? `help ${id}` : id
      )
    }
  })

  test.each([
    ['before', expected, undefined],
    ['after', expected, undefined],
    // The trigger after the root registers first on both sides.
    ['both', closed, expected],
    // A header's host serializes before the root exists, so hydration corrects it.
    ['header', expected, undefined],
    ['headerAndAfter', closed, expected],
  ] as const)(
    'hydration keeps an open overlay and its triggers accurate (%s)',
    async (placement, first, second) => {
      const props: CaseProps = { family, placement, visibility: 'open' }
      const root = document.body.appendChild(document.createElement('div'))
      appendServerHtml(root, server.generateHydrationScript() + server.renderToString(view(props)))
      if (!placement.startsWith('header')) expect(state(root)).toEqual(first)
      if (second) expect(state(root, 'second')).toEqual(second)
      const nodes = [...root.querySelectorAll('*')]
      const onOpenChange = vi.fn()
      const client = createClient()
      dispose = client.hydrate(() => client.DetachedTrigger({ ...props, onOpenChange }), root)
      client.flush()
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(state(root)).toEqual(first)
      if (second) expect(state(root, 'second')).toEqual(second)
      expect(nodes.every((node) => root.contains(node))).toBe(true)
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(diagnostics).toEqual([])
    }
  )
})

describe.each(['Tooltip', 'HoverCard', 'Popover'] as const)('%s', (family) => {
  test.each([
    ['defaultOpen', 'string'],
    ['defaultOpen', 'stream'],
    ['open', 'string'],
    ['open', 'stream'],
  ] as const)(
    'hydration keeps the popup anchored to a trigger after its root (%s, %s)',
    async (visibility, renderer) => {
      const props: CaseProps = { family, placement: 'after', visibility }
      const html =
        renderer === 'stream'
          ? await server.renderToStream(view(props))
          : server.renderToString(view(props))
      const root = document.body.appendChild(document.createElement('div'))
      appendServerHtml(root, server.generateHydrationScript() + html)
      const content = root.querySelector('[data-content]')
      const onOpenChange = vi.fn()
      const client = createClient()
      dispose = client.hydrate(() => client.DetachedTrigger({ ...props, onOpenChange }), root)
      client.flush()
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(content).not.toBeNull()
      expect(root.querySelector('[data-content]')).toBe(content)
      // The positioner stays hidden until it has an anchor to measure.
      expect(root.querySelector<HTMLElement>('[data-part="positioner"]')!.style.visibility).toBe(
        'visible'
      )
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(diagnostics).toEqual([])
    }
  )
})
