import type { RadioGroupOptions as CoreRadioGroupOptions } from '@xenon-ui/core'
import { radioGroup } from '@xenon-ui/core'
import type { AnyPart, CompositeDirection } from '@xenon-ui/core'
import type { RadioValue } from '@xenon-ui/core'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  omit,
  onSettled,
  untrack,
} from 'solid-js'

import type { NativeBooleanAttributes } from '../internal/host'
import { booleanAttribute, setRef } from '../internal/host'
import { serverAssociations } from '../field/server-associations'
import { RadioGroupContext } from './context'
import type { RadioGroupContextValue, RadioGroupEntry } from './context'
import { RadioGroupItem } from './item'
import { spread } from '../spread'
import { subscribeFormReset } from '../internal/form-reset'
import { createOrderObserver } from '../internal/order-observer'
import { createOrderedRegistry } from '../internal/ordered-registry'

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

/**
 * Provides selection and item registration around a radiogroup host.
 *
 * @remarks
 * Items register while rendering on the server and in an effect on the client.
 * They stay in DOM order. The root's descendants are observed, because without an
 * enabled selection the first enabled item is the tab stop, and a custom host's keydown
 * reads the order again before it navigates. A custom host that is the tab stop keeps it
 * while focused, even if another item becomes first. A root component that drops its ref is not
 * observed. Custom-host navigation schedules focus on settlement; selection callbacks
 * run synchronously. Native input keys remain browser-owned.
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

  const registry = createOrderedRegistry<RadioGroupEntry>((entry) => entry.elements.el)
  const [root, setRoot] = createSignal<HTMLElement | undefined>(undefined, { ownedWrite: true })
  /** Focused element in the root's document or shadow tree. */
  const [focused, setFocused] = createSignal<Element | null>(null, { ownedWrite: true })
  /** Browsers may drop focus from a moved or removed node without an event, so read it again. */
  const syncFocus = () => {
    const tree = untrack(root)?.getRootNode() as Partial<DocumentOrShadowRoot> | undefined
    setFocused(tree?.activeElement ?? null)
  }
  createOrderObserver(root, () => {
    syncFocus()
    registry.refresh()
  })
  createEffect(root, (node) => {
    if (!node) return
    // When the window loses focus, focusout fires but the active element stays the same.
    node.addEventListener('focusin', syncFocus, true)
    node.addEventListener('focusout', syncFocus, true)
    return () => {
      node.removeEventListener('focusin', syncFocus, true)
      node.removeEventListener('focusout', syncFocus, true)
    }
  })
  const [ambient, setAmbient] = createSignal<CompositeDirection>('ltr')
  const [internal, setInternal] = createSignal<RadioValue | undefined>(
    untrack(() => own.defaultValue)
  )

  const generated = createUniqueId()
  const controlled = () => own.value !== undefined
  const current = () => own.value ?? internal()

  /** Store an uncontrolled request before notifying the author. */
  const change = (next: RadioValue) => {
    if (!untrack(controlled)) setInternal(next)
    own.onValueChange?.(next)
  }

  const build = (entries: readonly RadioGroupEntry[]) => {
    // Core checks every candidate while resolving the tab stop. Keep the first match.
    const byValue = new Map<RadioValue, RadioGroupEntry>()
    for (const entry of entries) if (!byValue.has(entry.value)) byValue.set(entry.value, entry)
    return radioGroup({
      items: entries.map((entry) => entry.value),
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
      itemDisabled: (value) => byValue.get(value)?.disabled ?? false,
      onValueChange: change,
      onActiveChange: (value) => {
        // Look the item up again, because the change handler may have replaced it.
        onSettled(() =>
          registry
            .current()
            .find((entry) => entry.value === value)
            ?.elements.el?.focus()
        )
      },
    })
  }
  const compute = () => build(registry.entries())
  const memo = createMemo(compute)
  // Server memos do not update as items register.
  const result = isServer ? compute : memo
  /**
   * Item in the tab order. Without an enabled selection, a focused custom host that is already
   * the stop keeps it when another item becomes first. Otherwise Shift+Tab would move to that
   * item instead of leaving the group. Browsers handle this themselves for native radios.
   */
  const stop = createMemo<RadioGroupEntry | undefined>((previous) => {
    const { active, value } = result().state
    const entries = registry.entries()
    const target = focused()
    if (previous && active !== value) {
      const entry = entries.find((item) => item.elements === previous.elements)
      const { el, input } = previous.elements
      if (entry && !entry.disabled && el && el === target && el !== input) return entry
    }
    return entries.find((item) => item.value === active)
  })
  const associations = isServer ? serverAssociations() : undefined
  let finished = false

  /** Match native checked properties to the selection after controlled or canceled changes. */
  const repair = () => {
    const value = result().state.value
    for (const { elements, value: item } of registry.current())
      if (elements.input) elements.input.checked = item === value
  }
  /**
   * Schedule a repair one pass after settlement. A change handler may also rename items, and
   * their registrations update in effects that Solid queues behind the first callback.
   */
  const resync = () => {
    onSettled(() => onSettled(repair))
  }

  const register: RadioGroupContextValue['register'] = (elements, snapshot) => {
    const registration = registry.register({ ...snapshot, elements })
    return {
      update: (next) => registration.update({ ...next, elements }),
      dispose: registration.dispose,
    }
  }
  /** Custom hosts navigate the order at the time of the key. Native hosts have no keydown. */
  const part: RadioGroupContextValue['part'] = (value, request) => {
    const { attrs, on } = result().parts.item(value, request) as AnyPart
    if (!on.keydown) return { attrs, on }
    return {
      attrs,
      on: {
        ...on,
        keydown(event: KeyboardEvent) {
          const latest = build(registry.refresh()).parts.item(value, request) as AnyPart
          latest.on.keydown?.(event as never)
        },
      },
    }
  }

  const context: RadioGroupContextValue = {
    register,
    part,
    tabindex: (value, host, element) => {
      if (!associations) {
        const entry = stop()
        const enabled = entry && !entry.disabled && !result().state.disabled
        return enabled && entry.value === value ? 0 : -1
      }
      const read = () => result().parts.item(value, { host }).attrs.tabindex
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
    setRoot(node)
    setRef(() => own.ref, node)
  }

  /** Use the first registered native radio or mirror, including a null form owner. */
  const owningForm = (): HTMLFormElement | null => {
    for (const entry of registry.current())
      if (entry.elements.input) return entry.elements.input.form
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
