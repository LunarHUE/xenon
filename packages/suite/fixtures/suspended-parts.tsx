import { Loading } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Menu } from '@xenon-ui/solid/menu'
import { NumberField } from '@xenon-ui/solid/number-field'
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

/** Parts whose siblings reference a suspended NumberField.Input or Menu.SubTrigger by ID. */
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
