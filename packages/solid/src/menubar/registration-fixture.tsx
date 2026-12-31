import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
import { Menubar } from './index'

export { hydrate, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface MenuData {
  value: string
  disabled?: boolean
  id?: string
}
export interface Controls {
  setMenu(next: MenuData | undefined): void
}

/** The first menu takes its value, disabled flag and trigger ID from an unkeyed Show condition. */
export function Page(props: { controls?: Controls }): JSX.Element {
  const [menu, setMenu] = createSignal<MenuData | undefined>({ value: 'file', id: 'file' })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setMenu = (next) => void setMenu(next)
  return (
    <Menubar defaultValue="file">
      <Show when={menu()}>
        <Menubar.Menu value={menu()!.value}>
          <Menubar.Trigger id={menu()!.id} disabled={menu()!.disabled}>
            File
          </Menubar.Trigger>
          <Menubar.Positioner>
            <Menubar.Content>
              <Menubar.Item>New</Menubar.Item>
            </Menubar.Content>
          </Menubar.Positioner>
        </Menubar.Menu>
      </Show>
      <Menubar.Menu value="edit">
        <Menubar.Trigger>Edit</Menubar.Trigger>
      </Menubar.Menu>
    </Menubar>
  )
}
