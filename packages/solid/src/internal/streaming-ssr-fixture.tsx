import { renderToStream } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createMemo, Loading, Show } from 'solid-js'
import { Field } from '../field'
import { Resizable } from '../resizable'

const after = async <T,>(ms: number, value: T) => {
  await new Promise((resolve) => setTimeout(resolve, ms))
  return value
}

/** Suspends once, then renders its children. */
function Late(props: { children: JSX.Element }) {
  const ready = createMemo(() => after(5, true))
  return <Show when={ready()}>{props.children}</Show>
}

const scenes = {
  /** The label, its control and the description all arrive in one late fragment. */
  field: () => (
    <Field id="late">
      <Loading fallback={<i>Loading</i>}>
        <Field.Description>Work address</Field.Description>
        <Field.Label>Email</Field.Label>
        <Field.Control id="email" />
        <Late>
          <i>Ready</i>
        </Late>
      </Loading>
    </Field>
  ),
  /** The panel asks for its attributes before the root finishes, then waits for its content. */
  panel: () => (
    <Resizable defaultSizes={[30, 70]}>
      <Resizable.Panel index={0}>Left</Resizable.Panel>
      <Loading fallback={<i>Loading</i>}>
        <Resizable.Handle index={0} aria-label="Resize" />
        <Resizable.Panel index={1} id="late-panel">
          <Late>Right</Late>
        </Resizable.Panel>
      </Loading>
    </Resizable>
  ),
  /** The boundary never suspends, so its label must still wait for the later control's ID. */
  idle: () => (
    <Field>
      <Loading fallback={<i>Loading</i>}>
        <Field.Label>Email</Field.Label>
      </Loading>
      <div>
        <Field.Control id="email" />
      </div>
    </Field>
  ),
  /** The label's content is ready long before the ID its `for` attribute needs. */
  pendingId: () => {
    const id = createMemo(() => after(50, 'email'))
    return (
      <Field>
        <Loading fallback={<i>Loading</i>}>
          <Field.Label>
            <Late>Email</Late>
          </Field.Label>
        </Loading>
        <Loading fallback={<i>Loading</i>}>
          <Field.Control id={id()} />
        </Loading>
      </Field>
    )
  },
  /** A pending boundary inside a late one streams its own fragment. */
  nested: () => (
    <Field>
      <Field.Control id="email" />
      <Loading fallback={<i>Loading</i>}>
        <Late>
          <Loading fallback={<i>Loading</i>}>
            <Late>
              <Field.Label>Email</Field.Label>
            </Late>
          </Loading>
        </Late>
      </Loading>
    </Field>
  ),
}

/** Render a scene either awaited, which inlines late fragments, or as the chunks a browser gets. */
export async function renderScene(name: keyof typeof scenes, chunked: boolean): Promise<string> {
  const errors: unknown[] = []
  const stream = renderToStream(scenes[name], { onError: (error) => errors.push(error) })
  const html = chunked
    ? await new Promise<string>((resolve) => {
        let output = ''
        stream.pipe({
          write: (chunk: string) => void (output += chunk),
          end: () => resolve(output),
        })
      })
    : await stream
  if (errors.length) throw new AggregateError(errors, 'SSR stream failed')
  return html
}
