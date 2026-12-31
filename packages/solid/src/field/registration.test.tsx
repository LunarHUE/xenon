import { render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { Match, Show, Switch, createSignal, flush } from 'solid-js'
import { expect, test } from 'vitest'

import { CheckboxGroup } from '../checkbox-group'
import { Checkbox } from '../checkbox'
import { Field } from './index'

const attribute = (container: HTMLElement, selector: string, name: string) =>
  container.querySelector(selector)!.getAttribute(name)

test.each(['Description', 'Error'] as const)(
  'Field.%s IDs update in place, fall back and leave',
  (name) => {
    const Part = Field[name] as (props: { id?: string }) => JSX.Element
    const [part, setPart] = createSignal<{ id?: string } | undefined>({ id: 'one' })
    const { container } = render(() => (
      <Field id="base" invalid>
        <Field.Control />
        <Show when={part()}>
          <Part id={part()!.id} />
        </Show>
        <Part id="last" />
      </Field>
    ))
    const ids = () => attribute(container, 'input', 'aria-describedby')
    flush()
    expect(ids()).toBe('one last')
    setPart({ id: 'two' })
    flush()
    expect(ids()).toBe('two last')
    setPart({})
    flush()
    expect(ids()).toBe(`base-${name.toLowerCase()} last`)
    setPart(undefined)
    flush()
    expect(ids()).toBe('last')
    setPart({ id: 'three' })
    flush()
    expect(ids()).toBe('three last')
  }
)

test('a replacement with the same ID survives cleanup of the part it replaced', () => {
  const [first, setFirst] = createSignal(true)
  const { container } = render(() => (
    <Field>
      <Field.Control />
      <Switch>
        <Match when={first()}>
          <Field.Description id="note">Old</Field.Description>
        </Match>
        <Match when={!first()}>
          <Field.Description id="note">New</Field.Description>
        </Match>
      </Switch>
    </Field>
  ))
  flush()
  setFirst(false)
  flush()
  expect(attribute(container, 'input', 'aria-describedby')).toBe('note')
  expect(container.querySelector('#note')).toHaveTextContent('New')
})

test('an error registered while hidden keeps its current ID for later', () => {
  const [id, setId] = createSignal('one')
  const [invalid, setInvalid] = createSignal(false)
  const { container } = render(() => (
    <Field invalid={invalid()}>
      <Field.Control />
      <Field.Error id={id()} />
    </Field>
  ))
  flush()
  setId('two')
  flush()
  expect(attribute(container, 'input', 'aria-describedby')).toBeNull()
  setInvalid(true)
  flush()
  expect(attribute(container, 'input', 'aria-describedby')).toBe('two')
})

test('label and control IDs update and leave with an unkeyed Show', () => {
  const [part, setPart] = createSignal<{ id: string } | undefined>({ id: 'one' })
  const { container } = render(() => (
    <Field id="base">
      <Show when={part()}>
        <Field.Label id={`label-${part()!.id}`} data-shown />
      </Show>
      <Field.Label id="fixed" data-fixed />
      <Show when={part()}>
        <Field.Control as="div" id={`control-${part()!.id}`} />
      </Show>
    </Field>
  ))
  for (const id of ['one', 'two']) {
    setPart({ id })
    flush()
    expect(attribute(container, '[data-fixed]', 'for')).toBe(`control-${id}`)
    expect(attribute(container, `#control-${id}`, 'aria-labelledby')).toBe(`label-${id} fixed`)
  }
  setPart(undefined)
  flush()
  expect(attribute(container, '[data-fixed]', 'for')).toBe('base-control')
})

test('descriptions inside CheckboxGroup update and leave too', () => {
  const [part, setPart] = createSignal<{ id: string } | undefined>({ id: 'one' })
  const { container } = render(() => (
    <CheckboxGroup>
      <Show when={part()}>
        <Field.Description id={part()!.id} />
      </Show>
      <Field.Description id="last" />
    </CheckboxGroup>
  ))
  const ids = () => attribute(container, '[role="group"]', 'aria-describedby')
  flush()
  expect(ids()).toBe('one last')
  setPart({ id: 'two' })
  flush()
  expect(ids()).toBe('two last')
  setPart(undefined)
  flush()
  expect(ids()).toBe('last')
})

test('Checkbox and CheckboxGroup publish IDs without retaining a removed child', () => {
  const [id, setId] = createSignal<string | undefined>('one')
  const { container } = render(() => (
    <>
      <Field id="base">
        <Field.Label />
        <Show when={id()}>{(value) => <Checkbox id={value()} />}</Show>
      </Field>
      <CheckboxGroup data-tested-group="yes">
        <Show when={id()}>{(value) => <CheckboxGroup.Label id={`group-${value()}`} />}</Show>
      </CheckboxGroup>
    </>
  ))
  for (const next of ['one', 'two', undefined, 'three']) {
    setId(next)
    flush()
    expect(attribute(container, 'label', 'for')).toBe(next ?? 'base-control')
    expect(attribute(container, '[data-tested-group]', 'aria-labelledby')).toBe(
      next ? `group-${next}` : null
    )
  }
})
