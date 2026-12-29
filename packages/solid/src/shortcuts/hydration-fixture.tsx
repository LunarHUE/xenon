import { Loading } from '@solidjs/web'
import { createMemo, For } from 'solid-js'
import { Command } from '../command'
import { createShortcut, useShortcuts } from '.'

export { generateHydrationScript, hydrate, render, renderToStream } from '@solidjs/web'

function Hint(props: { name: string; binding: string; onFire: (name: string) => void }) {
  const shortcut = createShortcut(props.binding, () => props.onFire(props.name))
  return (
    <button
      data-hint={props.name}
      aria-keyshortcuts={shortcut.ariaKeyshortcuts()}
      title={shortcut.label()}
    >
      {shortcut.keys().join('+')}
    </button>
  )
}
function Late(props: { ready: Promise<string>; onFire: (name: string) => void }) {
  const state = createMemo(async () => await props.ready)
  return (
    <span data-gate={state()}>
      {state() ? <Hint name="late" binding="Mod+L" onFire={props.onFire} /> : null}
    </span>
  )
}

/** Platform-dependent hints in the shell, in a palette item and in a streamed boundary. */
export function ShortcutHints(props: { ready: Promise<string>; onFire: (name: string) => void }) {
  return (
    <main>
      <Hint name="save" binding="Mod+S" onFire={props.onFire} />
      <Command aria-label="Actions">
        <Command.Input />
        <Command.List>
          <Command.Item
            data-hint="jump"
            value="jump"
            shortcut="Mod+J"
            onSelect={() => props.onFire('jump')}
          >
            <Command.Shortcut />
          </Command.Item>
        </Command.List>
      </Command>
      <Loading fallback={<span>Loading</span>}>
        <Late ready={props.ready} onFire={props.onFire} />
      </Loading>
    </main>
  )
}

/** Registers without rendering, like a layout component or a root that mounted earlier. */
export function Register(props: { binding: string; description: string }) {
  createShortcut(props.binding, () => {}, { description: props.description })
  return null
}

function Rows(props: { name: string }) {
  const shortcuts = useShortcuts()
  return (
    <ul data-list={props.name}>
      <For each={shortcuts.list()}>{(shortcut) => <li>{shortcut.description}</li>}</For>
    </ul>
  )
}
function LateRows(props: { ready: Promise<string> }) {
  const state = createMemo(async () => await props.ready)
  return <div data-gate={state()}>{state() ? <Rows name="late" /> : null}</div>
}

function Registrations() {
  const save = createShortcut('Mod+S', () => {}, { description: 'Save' })
  return (
    <>
      <button data-active={String(save.active())}>Save</button>
      <Register binding="g n" description="New" />
    </>
  )
}

/** Help lists in the shell and in a streamed boundary, optionally after registrations. */
export function ShortcutHelp(props: { ready: Promise<string>; registers: boolean }) {
  return (
    <main>
      {props.registers ? <Registrations /> : null}
      <Rows name="shell" />
      <Loading fallback={<span>Loading</span>}>
        <LateRows ready={props.ready} />
      </Loading>
    </main>
  )
}
