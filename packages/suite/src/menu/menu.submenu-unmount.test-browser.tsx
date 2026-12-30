/**
 * Removing a menu whose submenu started open: teardown returns focus to the
 * submenu trigger, which changes the parent menu's active item. That must not
 * raise an error, wherever the trigger sits and whichever surfaces are portaled.
 *
 * @packageDocumentation
 */
import { ContextMenu, Menu, Menubar } from '@xenon-ui/solid'
import { render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, onTestFinished, test } from 'vitest'
import { userEvent } from 'vitest/browser'

async function settle() {
  flush()
  await new Promise<void>((resolve) => setTimeout(resolve, 60))
  flush()
}

/** Mounts a removable fixture and records errors thrown inside event dispatch. */
function mount(children: () => JSX.Element) {
  const errors: string[] = []
  const report = (event: ErrorEvent) => {
    event.preventDefault()
    errors.push(event.message)
  }
  window.addEventListener('error', report)
  const container = document.createElement('div')
  document.body.append(container)
  const [shown, setShown] = createSignal(true)
  const dispose = render(() => <Show when={shown()}>{children()}</Show>, container)
  onTestFinished(() => {
    try {
      dispose()
      flush()
    } finally {
      container.remove()
      window.removeEventListener('error', report)
    }
  })
  return { errors, setShown, dispose, ...within(document.body) }
}

interface Shape {
  first?: boolean
  outer?: boolean
  inner?: boolean
}

/** The three families share these parts, so one tree serves all of them. */
function Surface(props: Shape) {
  const submenu = () => (
    <Menu.Positioner>
      <Menu.Content aria-label="Formats">
        <Menu.Item>PDF</Menu.Item>
      </Menu.Content>
    </Menu.Positioner>
  )
  const surface = () => (
    <Menu.Positioner>
      <Menu.Content aria-label="Actions">
        <Show when={!props.first}>
          <Menu.Item>Copy</Menu.Item>
        </Show>
        <Menu.Sub defaultOpen>
          <Menu.SubTrigger>Export</Menu.SubTrigger>
          {props.inner ? <Menu.Portal>{submenu()}</Menu.Portal> : submenu()}
        </Menu.Sub>
      </Menu.Content>
    </Menu.Positioner>
  )
  return <>{props.outer ? <Menu.Portal>{surface()}</Menu.Portal> : surface()}</>
}

const families: Record<string, (shape: Shape) => JSX.Element> = {
  Menu: (shape) => (
    <Menu defaultOpen>
      <Menu.Trigger>Open</Menu.Trigger>
      <Surface {...shape} />
    </Menu>
  ),
  ContextMenu: (shape) => (
    <ContextMenu>
      <ContextMenu.Trigger>Row</ContextMenu.Trigger>
      <Surface {...shape} />
    </ContextMenu>
  ),
  Menubar: (shape) => (
    <Menubar defaultValue="file">
      <Menubar.Menu value="file">
        <Menubar.Trigger>File</Menubar.Trigger>
        <Surface {...shape} />
      </Menubar.Menu>
    </Menubar>
  ),
}
const shapes: Record<string, Shape> = {
  'without portals': {},
  'with a portaled submenu': { inner: true },
  'with a portaled root': { outer: true },
  'with the submenu first': { first: true },
}

describe('removing a menu with an initially open submenu', () => {
  for (const [family, renderFamily] of Object.entries(families))
    for (const [name, shape] of Object.entries(shapes))
      for (const removal of ['Show', 'dispose'] as const)
        test(`${family} ${name} removed by ${removal}`, async () => {
          const view = mount(() => renderFamily(shape))
          const open = async () => {
            await settle()
            if (family === 'ContextMenu') {
              await userEvent.click(view.getByText('Row'), { button: 'right' })
              await settle()
            }
            expect(view.getByRole('menu', { name: 'Formats' })).toBeVisible()
          }
          await open()
          if (removal === 'Show') view.setShown(false)
          else view.dispose()
          await settle()
          expect(view.errors).toEqual([])
          expect(view.queryAllByRole('menu')).toEqual([])
          expect(view.queryByText('Export')).toBeNull()
          if (removal === 'dispose') return
          view.setShown(true)
          await open()
          expect(view.errors).toEqual([])
        })
})
