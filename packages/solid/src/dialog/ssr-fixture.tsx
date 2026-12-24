import { renderToStream, renderToString } from '@solidjs/web'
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
