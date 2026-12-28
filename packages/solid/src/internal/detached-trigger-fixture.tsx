import { generateHydrationScript, hydrate, renderToStream, renderToString } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { AlertDialog } from '../alert-dialog'
import { Dialog } from '../dialog'
import { Drawer } from '../drawer'
import { HoverCard } from '../hover-card'
import { Menu } from '../menu'
import { Popover } from '../popover'
import { Tooltip } from '../tooltip'

export { flush, generateHydrationScript, hydrate, renderToStream, renderToString }

const families = { Dialog, AlertDialog, Drawer, Popover, HoverCard, Menu, Tooltip }
export type Family = keyof typeof families
export const names = Object.keys(families) as Family[]

/** Where the trigger sits relative to its root; header puts it inside an earlier component's host. */
export type Placement = 'inline' | 'before' | 'after' | 'both' | 'header' | 'headerAndAfter'
export type Visibility = 'defaultOpen' | 'open' | 'closed'

export interface CaseProps {
  family: Family
  placement: Placement
  visibility: Visibility
  /** Leave Content without an author ID, so references use the generated one. */
  generated?: boolean
  onOpenChange?: (open: boolean) => void
}

/** The families share the anatomy used here, so one structural type covers them all. */
type Part = (props: Record<string, unknown>) => JSX.Element
type Parts = Part &
  Record<'Trigger' | 'Positioner' | 'Content' | 'Item', Part> & {
    createHandle(): unknown
  }

function Header(props: { children: JSX.Element }): JSX.Element {
  return <header>{props.children}</header>
}

/** One overlay whose trigger is inline or connected through a handle. */
export function DetachedTrigger(props: CaseProps): JSX.Element {
  /* eslint-disable solid/reactivity -- Each fixture renders one fixed case. */
  const { family, placement, visibility } = props
  const Family = families[family] as unknown as Parts
  const handle = placement === 'inline' ? undefined : Family.createHandle()
  const [open, setOpen] = createSignal(true)
  const change = (next: boolean) => {
    props.onOpenChange?.(next)
    setOpen(next)
  }
  const id = props.generated ? undefined : 'content'
  /* eslint-enable solid/reactivity */
  const Trigger = (own: { id: string }) => (
    <Family.Trigger id={own.id} handle={handle} aria-describedby="help">
      {own.id}
    </Family.Trigger>
  )
  const Panel = () => {
    if (family === 'Menu')
      return (
        <Family.Positioner>
          <Family.Content id={id} data-content="">
            <Family.Item>Item</Family.Item>
          </Family.Content>
        </Family.Positioner>
      )
    const content = () => (
      <Family.Content id={id} data-content="" aria-label="Panel" aria-describedby="help">
        Content
      </Family.Content>
    )
    return family === 'Dialog' || family === 'AlertDialog' || family === 'Drawer' ? (
      content()
    ) : (
      <Family.Positioner>{content()}</Family.Positioner>
    )
  }
  const Root = () => {
    const state =
      visibility === 'open'
        ? {
            get open() {
              return open()
            },
          }
        : { defaultOpen: visibility === 'defaultOpen' }
    return (
      <Family handle={handle} onOpenChange={change} {...state}>
        {placement === 'inline' ? <Trigger id="trigger" /> : null}
        <Panel />
      </Family>
    )
  }
  if (placement === 'before')
    return (
      <main>
        <Trigger id="trigger" />
        <Root />
      </main>
    )
  if (placement === 'both')
    return (
      <main>
        <Trigger id="trigger" />
        <Root />
        <Trigger id="second" />
      </main>
    )
  if (placement === 'header' || placement === 'headerAndAfter')
    return (
      <main>
        <Header>
          <Trigger id="trigger" />
        </Header>
        <Root />
        {placement === 'headerAndAfter' ? <Trigger id="second" /> : null}
      </main>
    )
  return (
    <main>
      <Root />
      {placement === 'after' ? <Trigger id="trigger" /> : null}
    </main>
  )
}
