import { generateHydrationScript, hydrate, renderToStream, renderToString } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, flush, Loading, Show } from 'solid-js'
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

/**
 * Where the trigger sits relative to its root. Header puts it inside an earlier component's
 * host, inside puts it in its own root's subtree, and nested in another root of its family.
 */
export type Placement =
  'inline' | 'before' | 'after' | 'both' | 'header' | 'headerAndAfter' | 'inside' | 'nested'
/** How the template reaches a single trigger, which decides when it evaluates on the server. */
export type Composition = 'element' | 'call' | 'conditional' | 'show' | 'loading' | 'suspended'
export type Visibility = 'defaultOpen' | 'open' | 'closed'

export interface CaseProps {
  family: Family
  placement: Placement
  visibility: Visibility
  composition?: Composition
  /** Leave the trigger without author references. */
  bare?: boolean
  /** Give the trigger an author `aria-controls`. */
  controls?: string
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
    <Family.Trigger
      id={own.id}
      handle={handle}
      {...(props.bare ? {} : { 'aria-describedby': 'help' })}
      {...(props.controls ? { 'aria-controls': props.controls } : {})}
    >
      {own.id}
    </Family.Trigger>
  )
  const Late = () => {
    const id = createMemo(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1))
      return 'trigger'
    })
    return <Trigger id={id()} />
  }
  const shown = () => props.family === family
  /** The single trigger, reached the way the case asks for. */
  const composed = () => {
    switch (props.composition) {
      case 'call':
        return <>{Trigger({ id: 'trigger' })}</>
      case 'conditional':
        return <>{shown() ? <Trigger id="trigger" /> : null}</>
      case 'show':
        return (
          <Show when={shown()}>
            <Trigger id="trigger" />
          </Show>
        )
      case 'loading':
        return (
          <Loading fallback="pending">
            <Trigger id="trigger" />
          </Loading>
        )
      case 'suspended':
        return (
          <Loading fallback="pending">
            <Late />
          </Loading>
        )
      default:
        return <Trigger id="trigger" />
    }
  }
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
        {placement === 'inline' || placement === 'inside' ? composed() : null}
        <Panel />
      </Family>
    )
  }
  if (placement === 'before')
    return (
      <main>
        {composed()}
        <Root />
      </main>
    )
  // Another root of the same family, so the trigger inherits a context that is not its own.
  if (placement === 'nested')
    return (
      <main>
        <Root />
        <Family>{composed()}</Family>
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
      {placement === 'after' ? composed() : null}
    </main>
  )
}
