import type { JSX } from '@solidjs/web'
import { AlertDialog, Dialog, Drawer, HoverCard, Menu, Popover, Tooltip } from '@xenon-ui/solid'

const families = { AlertDialog, Dialog, Drawer, HoverCard, Menu, Popover, Tooltip }
export type DetachedTriggerFamily = keyof typeof families

/** The families share the anatomy used here, so one structural type covers them all. */
type Part = (props: Record<string, unknown>) => JSX.Element
type Parts = Part &
  Record<'Trigger' | 'Positioner' | 'Content' | 'Item', Part> & { createHandle(): unknown }

/**
 * An overlay whose only trigger sits before or after its root. It starts open, or
 * closed with a trigger that has its own `aria-describedby`.
 */
export function DetachedTriggerFixture(props: {
  family: DetachedTriggerFamily
  before: boolean
  closed: boolean
}) {
  // eslint-disable-next-line solid/reactivity -- The page fixes its family for its lifetime.
  const name = props.family
  const Family = families[name] as unknown as Parts
  const handle = Family.createHandle()
  const Trigger = () => (
    <Family.Trigger
      id="trigger"
      handle={handle}
      aria-describedby={props.closed ? 'help' : undefined}
      {...(name === 'HoverCard' ? { href: '#content' } : {})}
    >
      Details
    </Family.Trigger>
  )
  const Content = () => (
    <Family.Content id="content" aria-label="Panel" aria-describedby="help">
      {name === 'Menu' ? <Family.Item>Rename</Family.Item> : 'Content'}
    </Family.Content>
  )
  const floating = !name.includes('Dialog') && name !== 'Drawer'
  return (
    <main style={{ padding: '120px' }}>
      <p id="help">Help</p>
      {props.before ? <Trigger /> : null}
      <Family handle={handle} defaultOpen={!props.closed}>
        {floating ? (
          <Family.Positioner>
            <Content />
          </Family.Positioner>
        ) : (
          <Content />
        )}
      </Family>
      {props.before ? null : <Trigger />}
    </main>
  )
}
