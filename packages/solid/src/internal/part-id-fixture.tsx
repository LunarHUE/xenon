import { renderToStream, renderToString } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Loading, createMemo } from 'solid-js'
import { Accordion } from '../accordion'
import { Collapsible } from '../collapsible'
import { Tabs } from '../tabs'

/** Author IDs for the first tab, item or disclosure. */
export interface AuthorIds {
  trigger?: string
  panel?: string
}

/** Leaves the prop out entirely when a case supplies no ID. */
const idProps = (id: string | undefined) => (id === undefined ? {} : { id })

const cases = {
  tabs: (ids: AuthorIds) => (
    <Tabs defaultValue="a">
      <Tabs.List aria-label="Sections">
        <Tabs.Tab {...idProps(ids.trigger)} value="a">
          A
        </Tabs.Tab>
        <Tabs.Tab value="b">B</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel {...idProps(ids.panel)} value="a">
        Panel A
      </Tabs.Panel>
      <Tabs.Panel value="b">Panel B</Tabs.Panel>
    </Tabs>
  ),
  'tabs with panels first': (ids: AuthorIds) => (
    <Tabs defaultValue="a">
      <Tabs.Panel value="b">Panel B</Tabs.Panel>
      <Tabs.Panel {...idProps(ids.panel)} value="a">
        Panel A
      </Tabs.Panel>
      <Tabs.List aria-label="Sections">
        <Tabs.Tab {...idProps(ids.trigger)} value="a">
          A
        </Tabs.Tab>
        <Tabs.Tab value="b">B</Tabs.Tab>
      </Tabs.List>
    </Tabs>
  ),
  accordion: (ids: AuthorIds) => (
    <Accordion defaultValue="a" forceMount>
      <Accordion.Item value="a">
        <Accordion.Trigger {...idProps(ids.trigger)}>A</Accordion.Trigger>
        <Accordion.Panel {...idProps(ids.panel)}>Panel A</Accordion.Panel>
      </Accordion.Item>
      <Accordion.Item value="b">
        <Accordion.Trigger>B</Accordion.Trigger>
        <Accordion.Panel>Panel B</Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  ),
  collapsible: (ids: AuthorIds) => (
    <Collapsible defaultOpen>
      <Collapsible.Trigger {...idProps(ids.trigger)}>A</Collapsible.Trigger>
      <Collapsible.Content {...idProps(ids.panel)}>Panel A</Collapsible.Content>
    </Collapsible>
  ),
} satisfies Record<string, (ids: AuthorIds) => JSX.Element>

/** Every component whose parts refer to each other by ID. */
export const names = Object.keys(cases) as (keyof typeof cases)[]

/** Renders one component with the string renderer. */
export function renderString(name: keyof typeof cases, ids: AuthorIds): string {
  return renderToString(() => cases[name](ids))
}

/** Buffers one component from the streaming renderer. */
export async function renderStream(name: keyof typeof cases, ids: AuthorIds): Promise<string> {
  return await renderToStream(() => cases[name](ids))
}

/** Streams a component whose author IDs are still pending on the first render. */
export async function renderPendingIds(name: keyof typeof cases, ids: AuthorIds): Promise<string> {
  function Pending() {
    const loaded = createMemo(
      () => new Promise<AuthorIds>((resolve) => setTimeout(() => resolve(ids), 5))
    )
    return cases[name]({
      get trigger() {
        return loaded().trigger
      },
      get panel() {
        return loaded().panel
      },
    })
  }
  return await renderToStream(() => (
    <Loading fallback="Loading">
      <Pending />
    </Loading>
  ))
}

/** Delays its children, so the renderer streams them after the shell. */
function Late(props: { children: JSX.Element }) {
  const ready = createMemo(
    () => new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 5))
  )
  return <Loading fallback="Loading">{ready() ? props.children : null}</Loading>
}

const lateCases = {
  tabs: (ids: AuthorIds) => (
    <Tabs defaultValue="a">
      <Tabs.List aria-label="Sections">
        <Tabs.Tab {...idProps(ids.trigger)} value="a">
          A
        </Tabs.Tab>
      </Tabs.List>
      <Late>
        <Tabs.Panel {...idProps(ids.panel)} value="a">
          Panel A
        </Tabs.Panel>
      </Late>
    </Tabs>
  ),
  accordion: (ids: AuthorIds) => (
    <Accordion defaultValue="a">
      <Accordion.Item value="a">
        <Accordion.Trigger {...idProps(ids.trigger)}>A</Accordion.Trigger>
        <Late>
          <Accordion.Panel {...idProps(ids.panel)}>Panel A</Accordion.Panel>
        </Late>
      </Accordion.Item>
    </Accordion>
  ),
  'collapsible trigger': (ids: AuthorIds) => (
    <Collapsible defaultOpen>
      <Late>
        <Collapsible.Trigger {...idProps(ids.trigger)}>A</Collapsible.Trigger>
      </Late>
      <Collapsible.Content {...idProps(ids.panel)}>Panel A</Collapsible.Content>
    </Collapsible>
  ),
} satisfies Record<string, (ids: AuthorIds) => JSX.Element>

/** Buffers a component with one part in a boundary that resolves after its partner. */
export async function renderLate(name: keyof typeof lateCases, ids: AuthorIds): Promise<string> {
  return await renderToStream(() => lateCases[name](ids))
}

/** Pipes the same component, which sends the late boundary in its own template. */
export function pipeLate(name: keyof typeof lateCases, ids: AuthorIds): Promise<string> {
  return new Promise((resolve) => {
    let html = ''
    renderToStream(() => lateCases[name](ids)).pipe({
      write: (chunk: string) => void (html += chunk),
      end: () => resolve(html),
    })
  })
}

/** Renders an accordion whose panels are not regions, so they carry no name. */
export function renderWithoutRegions(ids: AuthorIds): string {
  return renderToString(() => (
    <Accordion defaultValue="a" region={false}>
      <Accordion.Item value="a">
        <Accordion.Trigger {...idProps(ids.trigger)}>A</Accordion.Trigger>
        <Accordion.Panel {...idProps(ids.panel)}>Panel A</Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  ))
}
