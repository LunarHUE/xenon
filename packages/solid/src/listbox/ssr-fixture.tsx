import { Loading, renderToStream, renderToString } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createMemo } from 'solid-js'
import { Listbox } from './listbox'
import { CheckboxGroup } from '../checkbox-group/checkbox-group'
import { Field } from '../field/field'

/** Server-only fixtures loaded with Vite's SSR transform, matching the suite server. */
export function renderListbox() {
  return renderToString(() => (
    <Listbox id="custom-list" defaultValue="a b" aria-label="Letters">
      <Listbox.Item value="a b">A B</Listbox.Item>
      <Listbox.Item value="a-b">A-B</Listbox.Item>
    </Listbox>
  ))
}
const plans = [{ value: 'free' }, { value: 'pro', disabled: true }, { value: 'team' }]
function Plans(props: { as?: (props: JSX.HTMLAttributes<HTMLDivElement>) => JSX.Element }) {
  return (
    <>
      <Listbox.Item as={props.as} value="free">
        free
      </Listbox.Item>
      <Listbox.Item as={props.as} value="pro" disabled>
        pro
      </Listbox.Item>
      <Listbox.Item as={props.as} value="team">
        team
      </Listbox.Item>
    </>
  )
}
function Host(props: JSX.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} />
}
const compound = {
  children: () => (
    <Listbox aria-label="Plan">
      <Plans />
    </Listbox>
  ),
  items: () => (
    <Listbox aria-label="Plan" items={plans}>
      <Plans />
    </Listbox>
  ),
  selected: () => (
    <Listbox aria-label="Plan" defaultValue="team">
      <Plans />
    </Listbox>
  ),
  multiple: () => (
    <Listbox aria-label="Plan" selectionMode="multiple" defaultValue={['pro', 'team']}>
      <Plans />
    </Listbox>
  ),
  'disabled-selected': () => (
    <Listbox aria-label="Plan" defaultValue="pro">
      <Plans />
    </Listbox>
  ),
  nested: () => (
    <Listbox aria-label="Plan">
      <div>{plans.length > 0 && <Plans />}</div>
    </Listbox>
  ),
  'virtual-focus': () => (
    <Listbox id="plans" aria-label="Plan" virtualFocus>
      <Plans />
    </Listbox>
  ),
  disabled: () => (
    <Listbox aria-label="Plan" disabled>
      <Plans />
    </Listbox>
  ),
  'custom-items': () => (
    <Listbox aria-label="Plan">
      <Plans as={Host} />
    </Listbox>
  ),
  'custom-root': () => (
    <Listbox as={Host} aria-label="Plan">
      <Plans />
    </Listbox>
  ),
  empty: () => <Listbox aria-label="Plan" />,
}
export type CompoundListboxCase = keyof typeof compound
/** Renders attributes that depend on options declared as children. */
export function renderCompoundListbox(name: CompoundListboxCase) {
  return renderToString(compound[name])
}
function Late() {
  const text = createMemo(async () => await Promise.resolve('late'))
  return <Listbox.Item value={text()}>{text()}</Listbox.Item>
}
/** Streams a listbox whose first options sit in a boundary that suspends. */
export async function renderStreamedListbox() {
  return await renderToStream(() => (
    <Listbox aria-label="Plan">
      <Loading fallback={<span>Loading</span>}>
        <Listbox.Item value="trial">trial</Listbox.Item>
        <Late />
      </Loading>
      <Plans />
    </Listbox>
  ))
}
/** Exercises associations whose targets render after the group's opening tag. */
export function renderCheckboxGroup() {
  return renderToString(() => (
    <CheckboxGroup id="custom-group" defaultValue={['a']} invalid>
      <CheckboxGroup.Label id="custom-label">Choices</CheckboxGroup.Label>
      <CheckboxGroup.Description id="custom-description">Pick one</CheckboxGroup.Description>
      <CheckboxGroup.Error id="custom-error">Missing</CheckboxGroup.Error>
      <Field id="item-a">
        <Field.Label>Apple</Field.Label>
        <CheckboxGroup.Item value="a" />
      </Field>
      <CheckboxGroup.Item value="b" aria-label="Banana" />
    </CheckboxGroup>
  ))
}

import { Select } from '../select'
import { Combobox } from '../combobox'
const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear' },
]
/** Checks initial select display, virtual focus, and native form state before hydration. */
export function renderSelect() {
  return renderToString(() => (
    <Select items={fruits} defaultValue="pear" defaultOpen name="fruit">
      <Select.Trigger id="select-trigger" aria-label="Fruit">
        <Select.Value />
      </Select.Trigger>
      <Select.Positioner>
        <Select.Content id="select-options">
          <Select.Item value="apple" />
          <Select.Item value="pear" id="selected-pear" />
        </Select.Content>
      </Select.Positioner>
    </Select>
  ))
}
/** Checks the editable selected label and form mirror before hydration. */
export function renderCombobox() {
  return renderToString(() => (
    <Combobox items={fruits} defaultValue="pear" defaultOpen name="fruit">
      <Combobox.Input id="combo-input" aria-label="Fruit" />
      <Combobox.Positioner>
        <Combobox.Content id="combo-options">
          <Combobox.Item value="pear" id="combo-pear">
            Pear
          </Combobox.Item>
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox>
  ))
}

/** Checks popup-search associations before the input or dialog has mounted in a browser. */
export function renderPopupCombobox() {
  return renderToString(() => (
    <Field>
      <Field.Label>Fruit</Field.Label>
      <Combobox items={fruits} inputPlacement="popup" defaultValue="pear" defaultOpen name="fruit">
        <Combobox.Trigger id="popup-combo-trigger">
          <Combobox.Value />
        </Combobox.Trigger>
        <Combobox.Positioner>
          <Combobox.Content id="popup-combo-dialog" aria-label="Choose fruit">
            <Combobox.Input id="popup-combo-search" aria-label="Search fruit" />
            <Combobox.Viewport id="popup-combo-options" aria-label="Fruit options" />
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox>
    </Field>
  ))
}
