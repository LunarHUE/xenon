import { Loading } from '@solidjs/web'
import { RadioGroup } from '@xenon-ui/solid/radio-group'
import { For, createMemo } from 'solid-js'

type Host = 'input' | 'button' | 'div'

/** Radios labelled `<id> a`, `<id> b` and a disabled `<id> c`, between two buttons. */
function Radios(props: { id: string; host: Host; selected?: string }) {
  return (
    <form id={props.id}>
      <button type="button">{props.id} before</button>
      <RadioGroup aria-label={props.id} name="r" defaultValue={props.selected}>
        <For each={['a', 'b', 'c']}>
          {(value) => (
            <RadioGroup.Item
              as={props.host as 'input'}
              value={value}
              disabled={value === 'c'}
              aria-label={`${props.id} ${value}`}
              style={{ display: 'inline-block', width: '20px', height: '20px' }}
            />
          )}
        </For>
      </RadioGroup>
      <button type="button">{props.id} after</button>
    </form>
  )
}

/** The checked radio streams after the shell, which has already given item a the tab stop. */
function Streamed() {
  const Late = () => {
    const ready = createMemo(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
      return true
    })
    return (
      <span data-ready={ready()}>
        <RadioGroup.Item as="button" value="b" aria-label="streamed b" />
      </span>
    )
  }
  return (
    <RadioGroup aria-label="streamed" defaultValue="b">
      <RadioGroup.Item as="button" value="a" aria-label="streamed a" />
      <Loading fallback={<span>Loading</span>}>
        <Late />
      </Loading>
    </RadioGroup>
  )
}

/** Radio groups whose tab stops and disabled items must hold before hydration. */
export function RadioGroupSsr() {
  return (
    <main>
      <Radios id="input-selected" host="input" selected="b" />
      <Radios id="input-empty" host="input" />
      <Radios id="button-selected" host="button" selected="b" />
      <Radios id="button-empty" host="button" />
      <Radios id="div-selected" host="div" selected="b" />
      <Streamed />
    </main>
  )
}
