import { Dialog, Drawer } from '@xenon-ui/solid'

const families = { dialog: Dialog, drawer: Drawer }

/** An initially open non-modal dialog or drawer whose Viewport lies over a page control. */
export function NonmodalViewportFixture(props: { family: string }) {
  // eslint-disable-next-line solid/reactivity -- Each page renders one family once.
  const Family = families[props.family as keyof typeof families]
  return (
    <main>
      <label>
        <input type="checkbox" /> Agree
      </label>
      <Family defaultOpen modal={false}>
        <Family.Viewport>
          <Family.Content style={{ position: 'absolute', right: '0', bottom: '0' }}>
            <Family.Title>Notice</Family.Title>
            <Family.Close>Dismiss</Family.Close>
          </Family.Content>
        </Family.Viewport>
      </Family>
    </main>
  )
}
