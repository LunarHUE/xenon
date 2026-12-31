import type { JSX } from '@solidjs/web'
import { For, createSignal } from 'solid-js'
import { Command } from './index'

export { generateHydrationScript, hydrate, render, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface PageProps {
  initial: readonly string[]
  onSelect?: (value: string) => void
  onItemSelect?: (value: string) => void
  onActiveChange?: (value: string | undefined) => void
  loop?: boolean
  /** Receives the list setter once, while the page is created. */
  expose?: (setValues: (next: readonly string[]) => void) => void
}

/** A palette whose keyed items can mount, move and unmount after hydration. */
export function Page(props: PageProps): JSX.Element {
  const [values, setValues] = createSignal(props.initial)
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  props.expose?.((next) => void setValues(next))
  return (
    <Command
      id="palette"
      loop={props.loop}
      onSelect={(value) => props.onSelect?.(value)}
      onActiveChange={(value) => props.onActiveChange?.(value)}
    >
      <Command.Input aria-label="Search" />
      <Command.List>
        <For each={values()}>
          {(value) => (
            <Command.Item value={value} onSelect={(selected) => props.onItemSelect?.(selected)}>
              {value}
            </Command.Item>
          )}
        </For>
      </Command.List>
    </Command>
  )
}
