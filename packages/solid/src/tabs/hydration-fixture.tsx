import type { ComponentProps, JSX } from '@solidjs/web'
import { Loading, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js'
import { Tabs } from '../tabs'

export { generateHydrationScript, hydrate, renderToStream, renderToString } from '@solidjs/web'

/** Initially selected panel variants whose tab stop must match a client render. */
export type PanelKind = 'button' | 'link' | 'host' | 'conditional' | 'text' | 'disabled' | 'author'

const Host = (props: ComponentProps<'section'>) => <section {...props} />

/** Two tabs whose first panel holds the content under test; the second holds a button. */
export function PanelTabStop(props: { kind: PanelKind }): JSX.Element {
  const [value, setValue] = createSignal('a')
  const [extra, setExtra] = createSignal(false)
  const content = () => {
    if (props.kind === 'text') return <p>Text</p>
    if (props.kind === 'link') return <a href="#target">Inside</a>
    return <button disabled={props.kind === 'disabled'}>Inside</button>
  }
  const panel = () => {
    if (props.kind === 'host')
      return (
        <Tabs.Panel as={Host} value="a" data-panel="a">
          {content()}
        </Tabs.Panel>
      )
    if (props.kind === 'conditional')
      return (
        <Show when={value() === 'a'}>
          <Tabs.Panel value="a" data-panel="a">
            {content()}
          </Tabs.Panel>
        </Show>
      )
    return (
      <Tabs.Panel value="a" data-panel="a" {...(props.kind === 'author' ? { tabindex: 0 } : {})}>
        {content()}
        <Show when={extra()}>
          <button>Added</button>
        </Show>
      </Tabs.Panel>
    )
  }
  return (
    <main>
      <Tabs value={value()} onValueChange={setValue}>
        <Tabs.List aria-label="Sections">
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Tabs.Tab value="b">B</Tabs.Tab>
        </Tabs.List>
        {panel()}
        <Tabs.Panel value="b" data-panel="b">
          <button>Inside B</button>
        </Tabs.Panel>
      </Tabs>
      <button id="add" onClick={() => setExtra(true)}>
        Add
      </button>
    </main>
  )
}

/** Tabs a, b and c whose c tab can be missing or disabled, and whose tabs can suspend. */
export interface SelectionOptions {
  /** Selection passed as value when controlled, otherwise as defaultValue. */
  value?: string
  controlled?: boolean
  c?: 'absent' | 'disabled'
  /** Render the panels before the list. */
  panelsFirst?: boolean
  /** Render every tab and panel through a component host. */
  component?: boolean
  /** Tabs that resolve behind a Loading boundary. */
  late?: readonly string[]
  /** Select another value and enable c while hydrating, as restoring saved state does. */
  restore?: { value: string; from: 'settled' | 'effect' | 'child' }
}

const TabHost = (props: ComponentProps<'span'>) => <span {...props} />

/** Runs a callback from a component inside Tabs once it settles. */
function Settled(props: { run: () => void }): JSX.Element {
  onSettled(() => props.run())
  return null
}

/** Panels a, b and c always mount; the options decide which tabs do. */
export function Selection(props: { options: SelectionOptions }): JSX.Element {
  // Each test renders fixed options, so these are read once.
  // eslint-disable-next-line solid/reactivity
  const { value: initial, controlled, c, panelsFirst, component, late, restore } = props.options
  const [value, setValue] = createSignal(initial)
  const [shown, setShown] = createSignal(c !== 'absent')
  const [disabled, setDisabled] = createSignal(c === 'disabled')
  const change = () => {
    setValue(restore?.value)
    setDisabled(false)
  }
  if (restore?.from === 'settled') onSettled(change)
  if (restore?.from === 'effect') createEffect(() => undefined, change)

  const Tab = (tab: { value: string }) => (
    <Tabs.Tab
      as={component ? (TabHost as unknown as 'button') : 'button'}
      value={tab.value}
      disabled={tab.value === 'c' && disabled()}
      data-tab={tab.value}
    >
      {tab.value}
    </Tabs.Tab>
  )
  const Late = (tab: { value: string }) => {
    const ready = createMemo(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      return true
    })
    return <span>{ready() ? <Tab value={tab.value} /> : null}</span>
  }
  const Entry = (tab: { value: string }) => (
    <Show when={late?.includes(tab.value)} fallback={<Tab value={tab.value} />}>
      <Loading fallback={<span>Loading</span>}>
        <Late value={tab.value} />
      </Loading>
    </Show>
  )
  const List = () => (
    <Tabs.List aria-label="Account">
      <Entry value="a" />
      <Entry value="b" />
      <Show when={shown()}>
        <Entry value="c" />
      </Show>
    </Tabs.List>
  )
  const Panel = (panel: { value: string }) => (
    <Tabs.Panel
      as={component ? (Host as unknown as 'div') : 'div'}
      value={panel.value}
      data-panel={panel.value}
    >
      {panel.value}
    </Tabs.Panel>
  )
  const Panels = () => (
    <>
      <Panel value="a" />
      <Panel value="b" />
      <Panel value="c" />
    </>
  )
  const Body = () => (
    <>
      {restore?.from === 'child' && <Settled run={change} />}
      <Show when={panelsFirst}>
        <Panels />
      </Show>
      <List />
      <Show when={!panelsFirst}>
        <Panels />
      </Show>
    </>
  )
  return (
    <main>
      {controlled ? (
        <Tabs value={value()} onValueChange={setValue}>
          <Body />
        </Tabs>
      ) : (
        <Tabs defaultValue={initial}>
          <Body />
        </Tabs>
      )}
      <button id="toggle" onClick={() => setShown((current) => !current)}>
        Toggle c
      </button>
    </main>
  )
}
