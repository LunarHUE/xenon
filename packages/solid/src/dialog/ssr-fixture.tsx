import { renderToStream, renderToString } from '@solidjs/web'
import type { ComponentProps } from '@solidjs/web'
import { AlertDialog } from '../alert-dialog/alert-dialog'
import { Drawer } from '../drawer/drawer'
import { Dialog } from './dialog'

const families = { dialog: Dialog, alert: AlertDialog, drawer: Drawer }
export type Family = keyof typeof families

/** Initially open inline anatomy whose native host takes semantics from Content. */
function InlineDialog(props: { family: Family }) {
  // eslint-disable-next-line solid/reactivity -- Each fixture renders one family once.
  const Family = families[props.family]
  return (
    <Family open>
      <Family.Viewport class="viewport" data-route="workflow">
        <Family.Content id="workflow" class="surface" data-surface="form">
          <Family.Title id="workflow-title">Workflow</Family.Title>
          <Family.Description id="workflow-help">Name the draft.</Family.Description>
          <input name="draft" value="Server draft" />
        </Family.Content>
      </Family.Viewport>
    </Family>
  )
}

export function renderInline(family: Family): string {
  return renderToString(() => <InlineDialog family={family} />)
}

export async function renderInlineStream(family: Family): Promise<string> {
  return await renderToStream(() => <InlineDialog family={family} />)
}

/** Generated IDs, with no authored attributes on any part. */
export function renderGenerated(): string {
  return renderToString(() => (
    <Dialog open>
      <Dialog.Viewport>
        <Dialog.Content>
          <Dialog.Title>Workflow</Dialog.Title>
          <Dialog.Description>Name the draft.</Dialog.Description>
        </Dialog.Content>
      </Dialog.Viewport>
    </Dialog>
  ))
}

/** Content's authored ARIA attributes win over Viewport's and over registered parts. */
export function renderAuthored(): string {
  return renderToString(() => (
    <Dialog open>
      <Dialog.Viewport aria-label="Viewport name" aria-describedby="viewport-help">
        <Dialog.Content id="authored" aria-label="Content name" aria-describedby="content-help">
          <Dialog.Title>Workflow</Dialog.Title>
          <Dialog.Description>Name the draft.</Dialog.Description>
        </Dialog.Content>
      </Dialog.Viewport>
    </Dialog>
  ))
}

/** Open anatomy whose trigger serializes before Content registers its authored ID. */
function TriggeredDialog(props: { family: Family; viewport: boolean }) {
  // eslint-disable-next-line solid/reactivity -- Each fixture renders one family once.
  const Family = families[props.family]
  const content = () => (
    <Family.Content id="custom">
      <Family.Title>Workflow</Family.Title>
      <Family.Description>Name the draft.</Family.Description>
    </Family.Content>
  )
  return (
    <Family defaultOpen>
      <Family.Trigger id="trigger">Open</Family.Trigger>
      {props.viewport ? <Family.Viewport>{content()}</Family.Viewport> : content()}
    </Family>
  )
}

export function renderTriggered(family: Family, viewport: boolean): string {
  return renderToString(() => <TriggeredDialog family={family} viewport={viewport} />)
}

export async function renderTriggeredStream(family: Family, viewport: boolean): Promise<string> {
  return await renderToStream(() => <TriggeredDialog family={family} viewport={viewport} />)
}

/** Handle triggers before, inside and after the root that owns the handle. */
export function renderHandleTriggers(): string {
  return renderToString(() => {
    const handle = Dialog.createHandle()
    return (
      <>
        <Dialog.Trigger id="before" handle={handle}>
          Before
        </Dialog.Trigger>
        <Dialog defaultOpen handle={handle}>
          <Dialog.Trigger id="inside" handle={handle}>
            Inside
          </Dialog.Trigger>
          <Dialog.Content id="custom" aria-label="Workflow" />
        </Dialog>
        <Dialog.Trigger id="after" handle={handle}>
          After
        </Dialog.Trigger>
      </>
    )
  })
}

/** A custom trigger host, which forwards the ID it receives while rendering. */
export function renderCustomTrigger(): string {
  const Host = (props: ComponentProps<'button'>) => <button {...props} />
  return renderToString(() => (
    <Dialog defaultOpen>
      <Dialog.Trigger as={Host} id="trigger">
        Open
      </Dialog.Trigger>
      <Dialog.Content id="custom" aria-label="Workflow" />
    </Dialog>
  ))
}

/** Content's own ID wins over the root's contentId. */
export function renderContentId(): string {
  return renderToString(() => (
    <Dialog defaultOpen contentId="root">
      <Dialog.Trigger id="trigger">Open</Dialog.Trigger>
      <Dialog.Content id="custom" aria-label="Workflow" />
    </Dialog>
  ))
}
