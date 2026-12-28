import { Loading } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Menu } from '@xenon-ui/solid/menu'
import { NumberField } from '@xenon-ui/solid/number-field'
import { ScrollArea } from '@xenon-ui/solid/scroll-area'
import { createMemo } from 'solid-js'

/** Suspends its children for 10 ms, so the surrounding shell is serialized without them. */
function Suspended(props: { children: JSX.Element }) {
  return (
    <Loading fallback={<span>Loading</span>}>
      <Gate>{props.children}</Gate>
    </Loading>
  )
}
function Gate(props: { children: JSX.Element }) {
  const state = createMemo(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
    return 'ready'
  })
  return <span data-gate={state()}>{state() ? props.children : null}</span>
}

/** Parts whose siblings reference a suspended or later part by ID. */
export function SuspendedParts() {
  return (
    <main>
      <NumberField defaultValue={3}>
        <NumberField.DecrementTrigger />
        <Suspended>
          <NumberField.Input id="quantity" />
        </Suspended>
        <NumberField.IncrementTrigger />
        <NumberField.Label>Quantity</NumberField.Label>
      </NumberField>
      <ScrollArea type="always">
        <Suspended>
          <ScrollArea.Viewport id="messages" aria-label="Messages" style={{ height: '60px' }}>
            <div style={{ height: '300px' }}>Messages</div>
          </ScrollArea.Viewport>
        </Suspended>
        <ScrollArea.Scrollbar aria-label="Scroll messages" style={{ width: '10px' }} />
      </ScrollArea>
      <ScrollArea type="always">
        <ScrollArea.Scrollbar aria-label="Scroll notes" style={{ width: '10px' }} />
        <ScrollArea.Viewport id="notes" aria-label="Notes" style={{ height: '60px' }}>
          <div style={{ height: '300px' }}>Notes</div>
        </ScrollArea.Viewport>
      </ScrollArea>
      <Menu defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Positioner>
          <Menu.Content>
            <Menu.Sub defaultOpen>
              <Suspended>
                <Menu.SubTrigger>More actions</Menu.SubTrigger>
              </Suspended>
              <Menu.Positioner>
                <Menu.Content>
                  <Menu.Item>Rename</Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Positioner>
      </Menu>
    </main>
  )
}
