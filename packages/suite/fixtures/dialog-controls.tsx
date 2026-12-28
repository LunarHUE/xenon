import { AlertDialog, Dialog, Drawer } from '@xenon-ui/solid'

const families = { dialog: Dialog, alert: AlertDialog, drawer: Drawer }

/**
 * An open dialog whose Content sets its own ID after the trigger renders.
 * family is dialog, alert or drawer; viewport hosts Content in a Viewport instead of inline.
 */
export function DialogControlsFixture(props: { family: string; viewport: boolean }) {
  // eslint-disable-next-line solid/reactivity -- Each page renders one family once.
  const Family = families[props.family as keyof typeof families]
  const content = () => (
    <Family.Content id="custom">
      <Family.Title>Edit profile</Family.Title>
      <Family.Description>Change your public name.</Family.Description>
      <Family.Close>Done editing</Family.Close>
    </Family.Content>
  )
  return (
    <main>
      <Family defaultOpen>
        <Family.Trigger id="trigger">Open editor</Family.Trigger>
        {props.viewport ? <Family.Viewport>{content()}</Family.Viewport> : content()}
      </Family>
    </main>
  )
}
