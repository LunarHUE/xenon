import { Loading } from '@solidjs/web'
import { createMemo } from 'solid-js'
import { Command } from '../command'
import { createShortcut } from '.'

export { generateHydrationScript, hydrate, renderToStream } from '@solidjs/web'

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
