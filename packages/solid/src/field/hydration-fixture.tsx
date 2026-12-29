import { Loading } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createMemo } from 'solid-js'
import { Menu } from '../menu'
import { NumberField } from '../number-field'
import { ScrollArea } from '../scroll-area'

export { generateHydrationScript, hydrate, renderToStream } from '@solidjs/web'

/** Holds its children until `ready` resolves on the server, inside its own boundary. */
function Suspended(props: { ready: Promise<string>; children: JSX.Element }) {
  return (
    <Loading fallback={<span>Loading</span>}>
      <Gate ready={props.ready}>{props.children}</Gate>
    </Loading>
  )
}
function Gate(props: { ready: Promise<string>; children: JSX.Element }) {
  const state = createMemo(async () => await props.ready)
  return <span data-gate={state()}>{state() ? props.children : null}</span>
}

/** Parts whose ID references point at a part that streams after them. */
export function SuspendedParts(props: { ready: Promise<string> }) {
  return (
    <main>
      <NumberField defaultValue={3}>
        <NumberField.DecrementTrigger data-ref="decrement" />
        <Suspended ready={props.ready}>
          <NumberField.Input id="quantity" />
        </Suspended>
        <NumberField.IncrementTrigger data-ref="increment" />
        <NumberField.Label data-ref="label">Quantity</NumberField.Label>
      </NumberField>
      <Menu open>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Positioner>
          <Menu.Content>
            <Menu.Sub open>
              <Suspended ready={props.ready}>
                <Menu.SubTrigger data-target="subtrigger">More</Menu.SubTrigger>
              </Suspended>
              <Menu.Positioner>
                <Menu.Content data-ref="submenu">
                  <Menu.Item>Rename</Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Positioner>
      </Menu>
      <Menu open>
        <Suspended ready={props.ready}>
          <Menu.Trigger data-target="trigger">Export</Menu.Trigger>
        </Suspended>
        <Menu.Positioner>
          <Menu.Content data-ref="menu">
            <Menu.Item>PDF</Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Menu>
      <ScrollArea>
        <Suspended ready={props.ready}>
          <ScrollArea.Viewport id="messages" />
        </Suspended>
        <ScrollArea.Scrollbar data-ref="scrollbar" />
      </ScrollArea>
    </main>
  )
}
