import type { ComponentProps, JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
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
