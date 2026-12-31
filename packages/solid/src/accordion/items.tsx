import type { NativeBooleanAttributes } from '../internal/host'
import { booleanAttribute, setRef } from '../internal/host'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import { Show, createEffect, createMemo, createUniqueId, omit, untrack } from 'solid-js'

import { AccordionItemContext, useAccordion, useAccordionItem } from './context'
import type { AccordionEntry, AccordionItemContextValue } from './context'
import { serverAssociations } from '../field/server-associations'
import { disclosureTrigger } from '../internal/disclosure-trigger'
import { createPartId } from '../internal/part-id'
import { createPresence, measure } from '../internal/presence'
import { createRegistration } from '../internal/registration'
import { spread } from '../spread'

/** Item-owned identity, disabled state, and mounting override. */
interface ItemOwn {
  /** Unique selection key captured once on item creation; later prop changes do not change its identity. */
  value: string
  /** Local trigger disabled flag, OR-combined with root disabled. Defaults to false. */
  disabled?: boolean
  /** Overrides root panel mounting even when false; omission inherits the root setting. */
  forceMount?: boolean
  /** Receives the item wrapper, not its trigger or panel. */
  ref?: unknown
}

/** Shared trigger/panel host ref contract. */
interface PartOwn {
  /** Receives the rendered part host; custom components must forward it. */
  ref?: unknown
}

/** Internal polymorphic part inputs used to update cross-part associations. */
type PartProps = PartOwn & {
  /** Rendered host used for native trigger classification. */
  as?: ValidComponent
  /** Author ID shared with the partner part; undefined restores the generated fallback. */
  id?: string
}

/** Polymorphic wrapper props with item-local state. */
export type AccordionItemProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof ItemOwn, 'ref'> | 'as'
> &
  NativeBooleanAttributes<Omit<ItemOwn, 'ref'>> & {
    /** Wrapper host, defaulting to div. */
    as?: T
  }

/** Polymorphic trigger props; an author ID also names the panel. */
export type AccordionTriggerProps<T extends ValidComponent = 'button'> = Omit<
  ComponentProps<T>,
  Exclude<keyof PartOwn, 'ref'> | 'as'
> &
  Omit<PartOwn, 'ref'> & {
    /** Trigger host, defaulting to button; literal input also retains native activation, others get generic button keys. */
    as?: T
  }

/** Polymorphic panel props; an author ID also becomes trigger aria-controls. */
export type AccordionPanelProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof PartOwn, 'ref'> | 'as'
> &
  Omit<PartOwn, 'ref'> & {
    /** Panel host, defaulting to div; custom components must forward props and refs. */
    as?: T
  }

/**
 * Provides stable item IDs and {@link createPresence} lifecycle to its descendants.
 * Registers in its first effect and removes the entry on owner cleanup. Local forceMount
 * overrides root presence attributes as well as the panel mounting decision.
 * @throws If rendered outside Accordion.
 */
export function AccordionItem<T extends ValidComponent = 'div'>(
  props: AccordionItemProps<T>
): JSX.Element {
  const own = props as ItemOwn & { as?: ValidComponent }
  const rest = omit(
    props as Record<string, unknown>,
    'as',
    'value',
    'disabled',
    'forceMount',
    'ref',
    'children'
  )
  const context = useAccordion('Accordion.Item')

  const base = createUniqueId()
  const associations = isServer ? serverAssociations() : undefined
  const [triggerId, claimTriggerId] = createPartId(`${base}-trigger`, (generated, id) =>
    associations?.replaceGeneratedId('aria-labelledby', generated, id)
  )
  const [panelId, claimPanelId] = createPartId(`${base}-panel`, (generated, id) =>
    associations?.replaceGeneratedId('aria-controls', generated, id)
  )

  const entry: AccordionEntry = {
    value: untrack(() => own.value),
    el: null,
    disabled: () => booleanAttribute(own.disabled),
    status: () => life.status(),
    ids: () => ({ trigger: triggerId(), content: panelId() }),
    claimTriggerId,
    claimPanelId,
  }

  const life = createPresence({
    open: () => context.isOpen(entry.value),
    forceMount: () => own.forceMount ?? context.forceMount(),
  })

  createRegistration(
    () => ({ disabled: entry.disabled() }),
    (snapshot) => context.register(entry, snapshot)
  )

  const value: AccordionItemContextValue = {
    entry,
    present: life.present,
    status: life.status,
    trigger: () => context.trigger(entry),
    panel: () => {
      const panel = context.panel(entry)
      // Item forceMount can override the root; its presence owns hidden state.
      return { attrs: { ...panel.attrs, ...life.part().attrs }, on: panel.on }
    },
    panelRef: life.ref,
  }

  const inner = createMemo(() => (
    <AccordionItemContext value={value}>
      {(props as { children?: JSX.Element }).children}
    </AccordionItemContext>
  ))

  const Host = dynamic(() => (own.as ?? 'div') as ValidComponent)
  const element = (
    <Host
      ref={(node: HTMLElement) => setRef(() => own.ref, node)}
      {...spread(context.item(entry), { ...rest })}
    >
      {inner()}
    </Host>
  )
  // eslint-disable-next-line solid/components-return-once -- server-only finalization; the environment never changes while mounted
  return associations ? associations.finish(element) : element
}

/**
 * Renders the item's disclosure and navigation trigger. Its ref supplies the focus
 * target and DOM ordering. {@link disclosureTrigger} adds generic activation where
 * needed; {@link spread} lets author handlers cancel core behavior. Disabled core
 * activation is blocked, but this part does not gate author handlers.
 * @throws If rendered outside Accordion.Item.
 */
export function AccordionTrigger<T extends ValidComponent = 'button'>(
  props: AccordionTriggerProps<T>
): JSX.Element {
  const own = props as PartProps
  const rest = omit(props as Record<string, unknown>, 'as', 'ref')
  const context = useAccordionItem('Accordion.Trigger')

  context.entry.claimTriggerId(() => own.id)

  const ref = (node: HTMLElement) => {
    context.entry.el = node
    setRef(() => own.ref, node)
  }

  const Host = dynamic(() => (own.as ?? 'button') as ValidComponent)
  return (
    <Host
      ref={ref}
      {...spread(
        disclosureTrigger(context.trigger(), !own.as || own.as === 'button' || own.as === 'input'),
        { ...rest, id: own.id ?? context.trigger().attrs.id }
      )}
    />
  )
}

/**
 * Renders while item presence requires it, retaining exit content until animation
 * completion. The ref feeds exit observation. Phase changes call {@link measure}
 * for --accordion-panel-height/width; no continuous resize observer is installed.
 * Author attributes override generated panel attributes through {@link spread}.
 * @throws If rendered outside Accordion.Item.
 */
export function AccordionPanel<T extends ValidComponent = 'div'>(
  props: AccordionPanelProps<T>
): JSX.Element {
  const own = props as PartProps
  const rest = omit(props as Record<string, unknown>, 'as', 'ref')
  const context = useAccordionItem('Accordion.Panel')

  let el: HTMLElement | undefined
  const ref = (node: HTMLElement) => {
    el = node
    context.panelRef(node)
    setRef(() => own.ref, node)
  }

  context.entry.claimPanelId(() => own.id)

  createEffect(
    () => context.status(),
    (status) => {
      if (el) measure(el, 'accordion-panel', status)
    }
  )

  const Host = dynamic(() => (own.as ?? 'div') as ValidComponent)
  return (
    <Show when={context.present()}>
      <Host
        ref={ref}
        {...spread(context.panel(), { ...rest, id: own.id ?? context.panel().attrs.id })}
      />
    </Show>
  )
}
