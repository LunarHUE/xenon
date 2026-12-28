import { createSignal } from 'solid-js'
import { Command } from '@xenon-ui/solid/command'
import { createShortcut } from '@xenon-ui/solid/shortcuts'

/** A button hint and a palette item whose shortcuts read differently on Apple platforms. */
export function ShortcutHints() {
  const [fired, setFired] = createSignal('')
  const fire = (name: string) => setFired((value) => value + name + ';')
  const save = createShortcut('Mod+S', () => fire('save'))
  return (
    <main>
      <button aria-keyshortcuts={save.ariaKeyshortcuts()} title={save.label()}>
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
      <output>{fired()}</output>
    </main>
  )
}
