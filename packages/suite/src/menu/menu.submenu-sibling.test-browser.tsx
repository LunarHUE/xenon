/**
 * Leaving an open submenu for its parent menu: hover, click and touch must close
 * only the submenus below the target, in a standalone Menu and in a Menubar,
 * with physically nested and portaled submenu surfaces.
 *
 * @packageDocumentation
 */
import { Menu } from '@xenon-ui/solid/menu'
import { Menubar } from '@xenon-ui/solid/menubar'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups
    .splice(0)
    .reverse()
    .forEach((cleanup) => cleanup())
  flush()
})

/** Outlasts the 150ms submenu open delay and the 200ms leave delay. */
async function settle(ms = 260) {
  flush()
  await new Promise((resolve) => setTimeout(resolve, ms))
  flush()
}

const log = vi.fn<(entry: string) => void>()
const entries = () => log.mock.calls.map(([entry]) => entry)
beforeEach(() => log.mockClear())

interface FixtureProps {
  family: 'menu' | 'menubar'
  portaled: boolean
}

/** File menu with plain, checkbox and disabled items beside two submenus, one of them two levels deep. */
function Fixture(props: FixtureProps) {
  const Surface = (own: { label: string; children: JSX.Element }) => {
    const surface = () => (
      <Menu.Positioner>
        <Menu.Content aria-label={own.label} style={{ display: 'grid' }}>
          {own.children}
        </Menu.Content>
      </Menu.Positioner>
    )
    return props.portaled ? <Menu.Portal>{surface()}</Menu.Portal> : surface()
  }
  const items = () => (
    <Menu.Positioner>
      <Menu.Content aria-label="File actions" style={{ display: 'grid' }}>
        <Menu.Item onSelect={() => log('select:Duplicate')}>Duplicate</Menu.Item>
        <Menu.CheckboxItem onCheckedChange={(checked) => log(`checked:${checked}`)}>
          Details
        </Menu.CheckboxItem>
        <Menu.Sub onOpenChange={(open) => log(`Export:${open}`)}>
          <Menu.SubTrigger>Export</Menu.SubTrigger>
          <Surface label="Export formats">
            <Menu.Item>Image</Menu.Item>
            <Menu.Sub onOpenChange={(open) => log(`Document:${open}`)}>
              <Menu.SubTrigger>Document</Menu.SubTrigger>
              <Surface label="Document formats">
                <Menu.Item>PDF</Menu.Item>
              </Surface>
            </Menu.Sub>
          </Surface>
        </Menu.Sub>
        <Menu.Sub onOpenChange={(open) => log(`Share:${open}`)}>
          <Menu.SubTrigger>Share</Menu.SubTrigger>
          <Surface label="Share targets">
            <Menu.Item>Email</Menu.Item>
          </Surface>
        </Menu.Sub>
        <Menu.Item disabled>Archive</Menu.Item>
      </Menu.Content>
    </Menu.Positioner>
  )
  return (
    <>
      {props.family === 'menubar' ? (
        <Menubar aria-label="Editor" onValueChange={(value) => log(`root:${value === 'file'}`)}>
          <Menubar.Menu value="file">
            <Menubar.Trigger>File</Menubar.Trigger>
            {items()}
          </Menubar.Menu>
        </Menubar>
      ) : (
        <Menu onOpenChange={(open) => log(`root:${open}`)}>
          <Menu.Trigger>File</Menu.Trigger>
          {items()}
        </Menu>
      )}
      <button style={{ position: 'fixed', right: '0', bottom: '0' }}>Outside</button>
    </>
  )
}

/** Renders into the target and opens the root menu, then Export with its first item focused. */
async function openExport(props: FixtureProps, target: HTMLElement = document.body) {
  const host = document.createElement('div')
  target.append(host)
  const dispose = render(() => <Fixture {...props} />, host)
  cleanups.push(() => {
    dispose()
    host.remove()
  })
  flush()
  const query = within(target)
  const item = (name: string, role = 'menuitem') => query.getByRole(role, { name })
  const menu = (name: string) => query.queryByRole('menu', { name })
  await userEvent.click(host.querySelector('[aria-haspopup="menu"]')!)
  await settle(60)
  await userEvent.click(item('Export'))
  await settle(60)
  expect(menu('Export formats')).toBeVisible()
  await userEvent.hover(item('Image'))
  await settle()
  expect(item('Image')).toHaveAttribute('data-highlighted')
  log.mockClear()
  return { query, item, menu }
}

/** Presses an element without hovering it, so only the outside-press path can close the submenu. */
function tap(target: HTMLElement) {
  const box = target.getBoundingClientRect()
  for (const type of ['pointerdown', 'pointerup'])
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        isPrimary: true,
        pointerType: 'touch',
        clientX: box.x + box.width / 2,
        clientY: box.y + box.height / 2,
      })
    )
}

const configurations = (['menu', 'menubar'] as const).flatMap((family) =>
  [false, true].map((portaled) => ({ family, portaled }))
)

describe.each(configurations)('$family, portaled submenus: $portaled', (props) => {
  test.each([
    ['plain', 'Duplicate', 'menuitem'],
    ['checkbox', 'Details', 'menuitemcheckbox'],
    ['disabled', 'Archive', 'menuitem'],
  ])(
    'hovering a %s sibling closes only the submenu menu.pointer.21 menubar.pointer.8',
    async (_kind, name, role) => {
      const { item, menu } = await openExport(props)
      await userEvent.hover(item(name, role))
      await settle()
      expect(menu('Export formats')).toBeNull()
      expect(menu('File actions')).toBeVisible()
      expect(item(name, role)).toHaveFocus()
      expect(item(name, role)).toHaveAttribute('data-highlighted')
      expect(entries()).toEqual(['Export:false'])
    }
  )

  test('hovering a second submenu trigger swaps the submenus menu.pointer.24 menu.dismissal.19 menubar.pointer.8', async () => {
    const { item, menu } = await openExport(props)
    await userEvent.hover(item('Share'))
    await settle()
    expect(menu('Export formats')).toBeNull()
    expect(menu('Share targets')).toBeVisible()
    expect(menu('File actions')).toBeVisible()
    expect(entries()).toEqual(['Export:false', 'Share:true'])
  })

  test('a plain sibling still selects after the pointer rests on it menu.pointer.21', async () => {
    const { item, menu } = await openExport(props)
    await userEvent.hover(item('Duplicate'))
    await settle()
    await userEvent.click(item('Duplicate'))
    await settle()
    expect(menu('File actions')).toBeNull()
    expect(entries()).toEqual(['Export:false', 'select:Duplicate', 'root:false'])
  })

  test('clicking a checkbox sibling toggles it and closes only the submenu menu.pointer.21', async () => {
    const { item, menu } = await openExport(props)
    await userEvent.click(item('Details', 'menuitemcheckbox'))
    await settle()
    expect(item('Details', 'menuitemcheckbox')).toHaveAttribute('aria-checked', 'true')
    expect(menu('Export formats')).toBeNull()
    expect(menu('File actions')).toBeVisible()
    expect(entries().toSorted()).toEqual(['Export:false', 'checked:true'])
  })

  test('a press on a sibling without hover closes only the submenu menu.pointer.21', async () => {
    const { item, menu } = await openExport(props)
    tap(item('Details', 'menuitemcheckbox'))
    await settle()
    expect(menu('Export formats')).toBeNull()
    expect(menu('File actions')).toBeVisible()
    expect(item('Export')).toHaveFocus()
    expect(entries()).toEqual(['Export:false'])
  })

  test('returning from a third level to the first trigger closes only the deepest menu menu.pointer.23 menubar.pointer.9', async () => {
    const { item, menu } = await openExport(props)
    await userEvent.click(item('Document'))
    await settle(60)
    expect(item('PDF')).toHaveFocus()
    log.mockClear()
    await userEvent.hover(item('Export'))
    await settle()
    expect(menu('Document formats')).toBeNull()
    expect(menu('Export formats')).toBeVisible()
    expect(entries()).toEqual(['Document:false'])
  })

  test('returning from a third level to a root item closes every submenu menu.pointer.23', async () => {
    const { item, menu } = await openExport(props)
    await userEvent.click(item('Document'))
    await settle(60)
    expect(item('PDF')).toHaveFocus()
    log.mockClear()
    await userEvent.hover(item('Duplicate'))
    await settle()
    expect(menu('Document formats')).toBeNull()
    expect(menu('Export formats')).toBeNull()
    expect(menu('File actions')).toBeVisible()
    expect(item('Duplicate')).toHaveFocus()
    expect(entries()).toEqual(['Document:false', 'Export:false'])
  })

  test('pressing outside the tree still closes every level menu.dismissal.4', async () => {
    const { query, menu } = await openExport(props)
    await userEvent.click(query.getByRole('button', { name: 'Outside' }))
    await settle()
    expect(menu('Export formats')).toBeNull()
    expect(menu('File actions')).toBeNull()
    expect(entries()).toEqual(['Export:false', 'root:false'])
  })
})

test('pressing a sibling inside a shadow root closes only the submenu menu.pointer.21', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  cleanups.push(() => host.remove())
  const inner = document.createElement('div')
  host.attachShadow({ mode: 'open' }).append(inner)
  const { item, menu } = await openExport({ family: 'menu', portaled: false }, inner)
  tap(item('Duplicate'))
  await settle()
  expect(menu('Export formats')).toBeNull()
  expect(menu('File actions')).toBeVisible()
  expect(entries()).toEqual(['Export:false'])
})

test('a sibling pressed right after a hovered trigger is clicked keeps the submenu closed menu.pointer.21', async () => {
  const { item, menu } = await openExport({ family: 'menu', portaled: false })
  await userEvent.keyboard('{Escape}')
  await settle()
  expect(menu('Export formats')).toBeNull()
  log.mockClear()
  // The hover's 150ms open delay is still running when the click opens the submenu.
  item('Export').dispatchEvent(
    new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' })
  )
  item('Export').click()
  await settle(50)
  expect(menu('Export formats')).toBeVisible()
  tap(item('Details', 'menuitemcheckbox'))
  await settle()
  expect(menu('Export formats')).toBeNull()
  expect(entries()).toEqual(['Export:true', 'Export:false'])
})
