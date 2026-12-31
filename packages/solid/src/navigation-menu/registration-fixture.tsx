import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
import { NavigationMenu as Nav } from './navigation-menu'

export { hydrate, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface ItemData {
  value: string
  disabled?: boolean
}
export interface Controls {
  setItem(next: ItemData | undefined): void
}

/** The first item and its panel take their value from an unkeyed Show condition. */
export function Page(props: { controls?: Controls }): JSX.Element {
  const [item, setItem] = createSignal<ItemData | undefined>({ value: 'products' })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setItem = (next) => void setItem(next)
  return (
    <Nav defaultValue="products">
      <Nav.List>
        <Show when={item()}>
          <Nav.Item value={item()!.value}>
            <Nav.Trigger disabled={item()!.disabled}>Products</Nav.Trigger>
          </Nav.Item>
        </Show>
        <Nav.Item value="docs">
          <Nav.Trigger>Docs</Nav.Trigger>
        </Nav.Item>
      </Nav.List>
      <Nav.Positioner>
        <Nav.Viewport>
          <Show when={item()}>
            <Nav.Content value={item()!.value}>
              <Nav.Link href="#products">All products</Nav.Link>
            </Nav.Content>
          </Show>
          <Nav.Content value="docs">
            <Nav.Link href="#docs">All docs</Nav.Link>
          </Nav.Content>
        </Nav.Viewport>
      </Nav.Positioner>
    </Nav>
  )
}
