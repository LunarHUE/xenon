import type { RadioGroupOptions as CoreRadioGroupOptions } from '@xenon-ui/core'
import { radioGroup } from '@xenon-ui/core'
import type { AnyPart, CompositeDirection } from '@xenon-ui/core'
import type { RadioValue } from '@xenon-ui/core'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import { createMemo, createSignal, createUniqueId, omit, onSettled, untrack } from 'solid-js'

import type { NativeBooleanAttributes } from '../internal/host'
import { booleanAttribute, setRef } from '../internal/host'
import { serverAssociations } from '../field/server-associations'
import { RadioGroupContext } from './context'
import type { RadioGroupContextValue, RadioGroupEntry } from './context'
import { RadioGroupItem } from './item'
import { spread } from '../spread'
import { subscribeFormReset } from '../internal/form-reset'

type RadioGroupOptions = NativeBooleanAttributes<CoreRadioGroupOptions>

/** Selection, navigation, and form options owned by the group adapter. */
interface Own extends Omit<
  RadioGroupOptions,
  'items' | 'direction' | 'describedBy' | 'itemDisabled' | 'onActiveChange'
> {
  /** Controlled selection while defined; undefined uses internal state. Values retain their string or number type. */
  value?: RadioGroupOptions['value']
  /** Initial uncontrolled selection, read once at setup; its current value is used again on form reset. */
  defaultValue?: RadioGroupOptions['value']
  /** Synchronous request for a different selection, after updating uncontrolled state. Initialization and reset are silent. */
  onValueChange?: RadioGroupOptions['onValueChange']
  /** Shared native radio name. Omission generates a name for native items but creates no custom-host mirrors. */
  name?: RadioGroupOptions['name']
  /** Explicit form ID for native items and custom-host mirrors; omission uses form ancestry. */
  form?: RadioGroupOptions['form']
  /** Horizontal navigation direction. Omission uses LTR initially, then reads ancestor/document dir on settlement. */
  dir?: RadioGroupOptions['direction']
  /** Receives the rendered group element. */
  ref?: unknown
}

/** Group options combined with the selected host's props; owned options take precedence in the type. */
export type RadioGroupProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof Own, 'ref'> | 'as'
> &
  Omit<Own, 'ref'> & {
    /** Rendered group host; defaults to div. */
    as?: T
  }

/** Compare mounted hosts for registration order; missing hosts compare equally. */
function byDomOrder(a: RadioGroupEntry, b: RadioGroupEntry): number {
  if (!a.elements.el || !b.elements.el) return 0
  const relation = a.elements.el.compareDocumentPosition(b.elements.el)
  if (relation & Node.DOCUMENT_POSITION_FOLLOWING) return -1
  if (relation & Node.DOCUMENT_POSITION_PRECEDING) return 1
  return 0
}

/**
 * Provides selection and item registration around a radiogroup host.
 *
 * @remarks
 * Items register while rendering on the server and in an effect on the client.
 * Client registration is sorted by DOM order when added; later DOM moves are not
 * observed. Custom-host navigation schedules focus on settlement; selection
 * callbacks run synchronously. Native input keys remain browser-owned.
 *
 * A document reset listener uses the first registered input's owning form. If
 * its reset is not canceled after dispatch, uncontrolled state returns to
 * the current defaultValue and native checked state is repaired after native reset.
 * Controlled state remains authoritative. Listener cleanup follows the owner.
 *
 * Supply the accessible group name and any Field associations explicitly; this
 * adapter does not consume Field context. Group aria-describedby is also appended
 * to each item's description IDs. Author host attributes override core attributes.
 */
function RadioGroupRoot<T extends ValidComponent = 'div'>(props: RadioGroupProps<T>): JSX.Element {
  const own = props as Own & { as?: ValidComponent; 'aria-describedby'?: string }
  const rest = omit(
    props as Record<string, unknown>,
    'as',
    'value',
    'defaultValue',
    'onValueChange',
    'name',
    'form',
    'orientation',
    'dir',
    'loop',
    'disabled',
    'readonly',
    'required',
    'invalid',
    'ref',
    'children'
  )

  // Keyed children unregister while Solid disposes an owned computation.
  const [entrySignal, setEntries] = createSignal<RadioGroupEntry[]>([], { ownedWrite: true })
  let registered: RadioGroupEntry[] = []
  const entries = () => (isServer ? registered : entrySignal())
  const [ambient, setAmbient] = createSignal<CompositeDirection>('ltr')
  const [internal, setInternal] = createSignal<RadioValue | undefined>(
    untrack(() => own.defaultValue)
  )

  const generated = createUniqueId()
  const controlled = () => own.value !== undefined
  const current = () => own.value ?? internal()
  const entryFor = (value: RadioValue) => entries().find((entry) => entry.value === value)

  /** Store an uncontrolled request before notifying the author. */
  const change = (next: RadioValue) => {
    if (!untrack(controlled)) setInternal(next)
    own.onValueChange?.(next)
  }

  const compute = () =>
    radioGroup({
      items: entries().map((entry) => entry.value),
      value: current(),
      name: own.name ?? generated,
      form: own.form,
      orientation: own.orientation ?? 'vertical',
      direction: own.dir ?? ambient(),
      loop: own.loop,
      disabled: booleanAttribute(own.disabled),
      readonly: booleanAttribute(own.readonly),
      required: booleanAttribute(own.required),
      invalid: own.invalid,
      describedBy: own['aria-describedby'],
      itemDisabled: (value) => entryFor(value)?.disabled ?? false,
      onValueChange: change,
      onActiveChange: (value) => {
        onSettled(() => entryFor(value)?.elements.el?.focus())
      },
    })
  const memo = createMemo(compute)
  // Server memos do not update as items register.
  const result = isServer ? compute : memo
  const associations = isServer ? serverAssociations() : undefined
  let finished = false

  /** Match native checked properties to the selection after controlled or canceled changes. */
  const repair = () => {
    const value = result().state.value
    for (const { elements, value: item } of entries())
      if (elements.input) elements.input.checked = item === value
  }
  /**
   * Schedule a repair one pass after settlement. A change handler may also rename items, and
   * their registrations update in effects that Solid queues behind the first callback.
   */
  const resync = () => {
    onSettled(() => onSettled(repair))
  }

  const publish = (next: RadioGroupEntry[]) => {
    registered = next
    if (!isServer) setEntries(next)
  }
  const register: RadioGroupContextValue['register'] = (elements, snapshot) => {
    publish([...registered, { ...snapshot, elements }].sort(byDomOrder))
    return {
      update: (next) =>
        publish(
          registered.map((entry) => (entry.elements === elements ? { ...next, elements } : entry))
        ),
      dispose: () => publish(registered.filter((entry) => entry.elements !== elements)),
    }
  }

  const context: RadioGroupContextValue = {
    register,
    part: (value, request) => result().parts.item(value, request) as AnyPart,
    tabindex: (value, host, element) => {
      const read = () => result().parts.item(value, { host }).attrs.tabindex
      if (!associations) return read()
      if (host === 'input') return undefined
      // An item that streams later never passes through this root, so it reads its value now.
      if (!element || finished) return read()
      return associations.attribute('tabindex', () => String(read()))
    },
    selected: () => result().state.value,
    fallback: () => own.defaultValue ?? own.value,
    name: () => own.name,
    form: () => own.form,
    required: () => result().state.required,
    disabled: () => result().state.disabled,
    interactive: () => result().state.interactive,
    resync,
  }

  const content = createMemo(() => (
    <RadioGroupContext value={context}>
      {(props as { children?: JSX.Element }).children}
    </RadioGroupContext>
  ))

  let el: HTMLElement | undefined
  const ref = (node: HTMLElement) => {
    el = node
    setRef(() => own.ref, node)
  }

  /** Use the first registered native radio or mirror, including a null form owner. */
  const owningForm = (): HTMLFormElement | null => {
    for (const entry of entries()) if (entry.elements.input) return entry.elements.input.form
    return null
  }

  onSettled(() => {
    if (!el) return
    // The root reflects the engine's direction; read inheritance above it.
    const nearest = el.parentElement?.closest('[dir]')
    const value = nearest?.getAttribute('dir') ?? el.ownerDocument.dir
    setAmbient(value === 'rtl' ? 'rtl' : 'ltr')

    const doc = el.ownerDocument
    return subscribeFormReset(doc, owningForm, () => {
      if (own.value === undefined) setInternal(own.defaultValue)
      resync()
    })
  })

  const Host = dynamic(() => (own.as ?? 'div') as ValidComponent)
  const element = (
    <Host ref={ref} {...spread(result().parts.root, { ...rest })}>
      {content()}
    </Host>
  )
  const output = associations ? associations.finish(element) : element
  finished = true
  return output
}

/** Radio group root with a required-context Item component. See {@link RadioGroupProps}. */
export const RadioGroup = /* @__PURE__ */ Object.assign(RadioGroupRoot, {
  /** Native radio by default, or a custom host with radio semantics and optional form mirror. */
  Item: RadioGroupItem,
})
