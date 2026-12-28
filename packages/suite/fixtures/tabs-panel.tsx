import { For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Tabs } from '@xenon-ui/solid/tabs'

/** Two tabs whose initially selected panel holds the given content. */
function Example(props: { name: string; children: JSX.Element }) {
  return (
    <Tabs defaultValue="first">
      <Tabs.List aria-label={props.name}>
        <For each={['first', 'second']}>
          {(value) => <Tabs.Tab value={value}>{`${props.name} ${value}`}</Tabs.Tab>}
        </For>
      </Tabs.List>
      <Tabs.Panel value="first">{props.children}</Tabs.Panel>
      <Tabs.Panel value="second">
        <button>{props.name} second action</button>
      </Tabs.Panel>
    </Tabs>
  )
}

/** Tabs whose selected value has a panel but no tab. */
function MissingTab() {
  return (
    <Tabs defaultValue="billing">
      <Tabs.List aria-label="Account">
        <Tabs.Tab value="profile">Profile</Tabs.Tab>
        <Tabs.Tab value="team">Team</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="profile">Profile panel</Tabs.Panel>
      <Tabs.Panel value="team">Team panel</Tabs.Panel>
      <Tabs.Panel value="billing">Billing panel</Tabs.Panel>
    </Tabs>
  )
}

/** Selected panels that do and do not contain something to focus, and a selection without a tab. */
export function TabsPanelFixture() {
  return (
    <main>
      <Example name="Button">
        <button>Button action</button>
      </Example>
      <Example name="Link">
        <a href="#target">Link action</a>
      </Example>
      <Example name="Text">
        <p>Text only</p>
      </Example>
      <MissingTab />
    </main>
  )
}
