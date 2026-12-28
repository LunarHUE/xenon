import { For, createEffect, createSignal, onSettled } from 'solid-js'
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

/** Runs a callback from a component inside Tabs once it settles. */
function Settled(props: { run: () => void }) {
  onSettled(() => props.run())
  return null
}

/** Controlled tabs that move from Draft to Sent, and enable Archive, while the page hydrates. */
function Restored(props: { from: 'settled' | 'effect' | 'child' }) {
  const [value, setValue] = createSignal('Draft')
  const [disabled, setDisabled] = createSignal(true)
  const change = () => {
    setValue('Sent')
    setDisabled(false)
  }
  onSettled(() => {
    if (props.from === 'settled') change()
  })
  createEffect(
    () => props.from === 'effect',
    (now) => {
      if (now) change()
    }
  )
  return (
    <section aria-label={`Restored from ${props.from}`}>
      <Tabs value={value()} onValueChange={setValue}>
        {props.from === 'child' && <Settled run={change} />}
        <Tabs.List aria-label="Mail">
          <Tabs.Tab value="Draft">Draft</Tabs.Tab>
          <Tabs.Tab value="Sent">Sent</Tabs.Tab>
          <Tabs.Tab value="Archive" disabled={disabled()}>
            Archive
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="Draft">Draft panel</Tabs.Panel>
        <Tabs.Panel value="Sent">Sent panel</Tabs.Panel>
        <Tabs.Panel value="Archive">Archive panel</Tabs.Panel>
      </Tabs>
    </section>
  )
}

/** Tabs whose panel focus, selection or disabled state differs between the server and settled page. */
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
      <Restored from="settled" />
      <Restored from="effect" />
      <Restored from="child" />
    </main>
  )
}
