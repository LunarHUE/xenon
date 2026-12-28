import { renderToStream, renderToString } from '@solidjs/web'
import type { ComponentProps } from '@solidjs/web'
import { For } from 'solid-js'
import { Command } from './index'
import type { CommandRootProps } from './index'

const data = [
  { value: 'apple', group: 'fruit' },
  { value: 'pear', group: 'fruit' },
  { value: 'carrot', group: 'veg' },
]

/** Input and Empty come before the items they depend on, as in the docs. */
function Parts() {
  return (
    <>
      <Command.Input aria-label="Search" />
      <Command.List aria-label="Results">
        <Command.Empty>No results</Command.Empty>
        <Command.Group value="fruit">
          <Command.GroupHeading>Fruit</Command.GroupHeading>
          <Command.Item value="apple">apple</Command.Item>
          <Command.Item value="pear">pear</Command.Item>
        </Command.Group>
        <Command.Item value="carrot">carrot</Command.Item>
        <Command.Item value="durian" disabled>
          durian
        </Command.Item>
      </Command.List>
    </>
  )
}

/** Serialize a palette whose items come from Command.Item children. */
export function renderDeclarative(props: CommandRootProps = {}) {
  return renderToString(() => (
    <Command {...props} id="palette">
      <Parts />
    </Command>
  ))
}

/** Serialize a palette on a component host, which must never see a serialization marker. */
export function renderCustomHost() {
  const seen: unknown[] = []
  function Host(props: ComponentProps<'section'>) {
    seen.push(...Object.values({ ...props }).filter((value) => typeof value === 'string'))
    return <section {...props} />
  }
  const html = renderToString(() => (
    <Command as={Host} id="palette">
      <Parts />
    </Command>
  ))
  return { html, seen }
}

/** The streaming renderer's complete HTML for the same palette. */
export async function renderDeclarativeStream(props: CommandRootProps = {}) {
  return await renderToStream(() => (
    <Command {...props} id="palette">
      <Parts />
    </Command>
  ))
}

/** Serialize an initially open Command.Dialog. */
export function renderDialog() {
  return renderToString(() => (
    <Command.Dialog defaultOpen id="palette">
      <Parts />
    </Command.Dialog>
  ))
}

/** Serialize a palette whose items come from the root's items prop. */
export function renderItems(props: CommandRootProps = {}) {
  return renderToString(() => (
    <Command {...props} id="palette" items={data}>
      <Command.Input aria-label="Search" />
      <Command.List aria-label="Results">
        {(items) => (
          <>
            <Command.Empty>No results</Command.Empty>
            <For each={items}>
              {(item) => <Command.Item value={item.value}>{item.value}</Command.Item>}
            </For>
          </>
        )}
      </Command.List>
    </Command>
  ))
}
