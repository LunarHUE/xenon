import { Dialog } from '@xenon-ui/solid'
import { Show, createSignal } from 'solid-js'

/** A direct link's inline dialog. The route owns visibility and the wizard keeps its input. */
export function RoutedDialogFixture() {
  const [path, setPath] = createSignal('/workflow')
  const [step, setStep] = createSignal(1)
  return (
    <main>
      <button onClick={() => setPath('/workflow')}>Go to workflow</button>
      <Show when={path() === '/workflow'}>
        <Dialog open onOpenChange={(open) => !open && setPath('/')}>
          <Dialog.Viewport class="viewport" data-route="workflow">
            <Dialog.Content id={`workflow-${step()}`} class="surface" data-step={step()}>
              <Dialog.Title id={`title-${step()}`}>Workflow step {step()}</Dialog.Title>
              <Dialog.Description id="workflow-help">Name the draft.</Dialog.Description>
              <label>
                Draft <input name="draft" />
              </label>
              <button onClick={() => setStep(step() + 1)}>Next step</button>
              <Dialog.Close>Leave workflow</Dialog.Close>
            </Dialog.Content>
          </Dialog.Viewport>
        </Dialog>
      </Show>
    </main>
  )
}
