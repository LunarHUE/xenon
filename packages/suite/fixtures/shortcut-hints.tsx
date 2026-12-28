import { createSignal, For } from 'solid-js'
import { Command } from '@xenon-ui/solid/command'
import { createShortcut, useShortcuts } from '@xenon-ui/solid/shortcuts'

/** A button hint, a palette item and a help list whose shortcuts read differently on Apple platforms. */
export function ShortcutHints() {
  const [fired, setFired] = createSignal('')
  const fire = (name: string) => setFired((value) => value + name + ';')
  const save = createShortcut('Mod+S', () => fire('save'), { description: 'Save' })
  const shortcuts = useShortcuts()
  return (
    <main>
      <button
        aria-keyshortcuts={save.ariaKeyshortcuts()}
        title={save.label()}
        data-active={String(save.active())}
      >
        Save <kbd>{save.keys().join('+')}</kbd>
      </button>
      <Command aria-label="Actions">
        <Command.Input />
        <Command.List>
          <Command.Item value="jump" shortcut="Mod+J" onSelect={() => fire('jump')}>
            Jump <Command.Shortcut />
          </Command.Item>
        </Command.List>
      </Command>
      <ul aria-label="Keyboard shortcuts">
        <For each={shortcuts.list()}>{(shortcut) => <li>{shortcut.label}</li>}</For>
      </ul>
      <output>{fired()}</output>
    </main>
  )
}
