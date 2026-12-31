import type { NativeBooleanAttributes } from '../internal/host'
import { booleanAttribute, setRef } from '../internal/host'
import type { CompositeOptions } from '@xenon-ui/core'
import { composite } from '@xenon-ui/core'
import type { AnyPart, CompositeDirection } from '@xenon-ui/core'
import { dynamic, isServer } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import { createMemo, createSignal, omit, onSettled } from 'solid-js'

import { ToolbarContext } from './context'
import type { ToolbarContextValue, ToolbarEntry } from './context'
import { ToolbarButton, ToolbarGroup, ToolbarLink, ToolbarSeparator } from './items'
import { spread } from '../spread'
import { createOrderedRegistry } from '../internal/ordered-registry'

/** Library-owned root settings, replacing matching host props. */
interface Own extends Pick<CompositeOptions<string>, 'orientation' | 'loop'> {
  /** Single arrow-navigation axis; defaults to horizontal. */
  orientation?: Exclude<CompositeOptions<string>['orientation'], 'both'>
  /** Explicit horizontal arrow direction, also forwarded to the root. Omission reads the nearest dir attribute after settling, defaulting to ltr. */
  dir?: CompositeOptions<string>['direction']
  /** Inherited button disabled state, defaulting to false. Links remain independent. */
  disabled?: boolean
  /** Receives the root host; custom components must forward it for ambient direction lookup. */
  ref?: unknown
}

/** Polymorphic root props with toolbar navigation settings; remaining host attributes override generated ones. */
export type ToolbarProps<T extends ValidComponent = 'div'> = Omit<
  ComponentProps<T>,
  Exclude<keyof Own, 'ref'> | 'as'
> &
  NativeBooleanAttributes<Omit<Own, 'ref'>> & {
    /** Root host or forwarding component, defaulting to div. */
    as?: T
  }

/**
 * Provides toolbar role and a shared roving tab stop for registered items.
 *
 * @remarks
 * Arrow, Home, and End navigation follows the core composite and moves DOM focus
 * after settling. Items register on the client; server output leaves each enabled
 * item tabbable until that registry exists. With no navigable items the root gets
 * tabindex=-1, not a sequential tab stop, and an item excluded while disabled never
 * holds tabindex=0. Ambient direction is read after settling and is not observed for
 * later ancestor attribute changes. Registration sorts by current DOM order, and each
 * item keydown re-reads that order first, so arrows, Home, and End follow hosts that
 * a keyed list moved without remounting. A move alone does not update the fallback
 * tab stop until the next keydown.
 * Supply an accessible toolbar name and forward props/ref from custom hosts.
 */
function ToolbarRoot<T extends ValidComponent = 'div'>(props: ToolbarProps<T>): JSX.Element {
  const own = props as Own & { as?: ValidComponent }
  const rest = omit(
    props as Record<string, unknown>,
    'as',
    'orientation',
    'loop',
    'disabled',
    'ref',
    'children'
  )

  const registry = createOrderedRegistry<ToolbarEntry>((entry) => entry.el)
  // Server markup must not depend on which items have registered so far, so it sees none.
  const entries = (): readonly ToolbarEntry[] => (isServer ? [] : registry.entries())
  const [active, setActive] = createSignal<ToolbarEntry>()
  // Signal reads stay at their committed value until the batch flushes; this mirror
  // sees writes made earlier in the same event, such as focus from an author handler.
  let latest: ToolbarEntry | undefined
  const activate = (next: ToolbarEntry | undefined) => {
    latest = next
    setActive(next)
  }
  const [ambient, setAmbient] = createSignal<CompositeDirection>('ltr')

  const orientation = () => own.orientation ?? 'horizontal'
  const direction = () => own.dir ?? ambient()
  const disabled = () => booleanAttribute(own.disabled)

  const build = (items: readonly ToolbarEntry[], stop = active()) =>
    composite<ToolbarEntry>({
      items,
      active: stop,
      disabled: (entry) => entry.excluded,
      orientation: orientation(),
      direction: direction(),
      loop: own.loop ?? true,
      onActiveChange: (entry) => {
        activate(entry)
        onSettled(() => entry.el?.focus())
      },
    })
  const engine = createMemo(() => build(entries()))

  const register: ToolbarContextValue['register'] = (entry, snapshot) => {
    const record = registry.register(Object.assign(entry, snapshot))
    return {
      update: (next) => record.update(Object.assign(entry, next)),
      dispose: record.dispose,
    }
  }

  /**
   * Publishes the current DOM order if hosts moved since registration and returns
   * navigation built from it. The latest stop, resolved in the old order, is pinned so
   * an unset active value cannot fall back to a different first item mid-event.
   */
  const resorted = () => {
    const before = registry.current()
    const next = registry.refresh()
    if (next === before) return undefined
    const pinned = build(before, latest).state.active
    activate(pinned)
    return build(next, pinned)
  }

  const navigable = () => entries().some((entry) => !entry.excluded)

  const context: ToolbarContextValue = {
    register,
    // Until the client registry exists, native items must remain keyboard reachable.
    // Excluded items never hold the stop, even when core falls back to one with no enabled peer.
    part: (entry, { excluded }) => {
      const part = engine().parts.item(entry)
      const attrs =
        isServer || entries().length === 0 || excluded
          ? { ...part.attrs, tabindex: excluded ? -1 : 0 }
          : part.attrs
      return {
        attrs,
        on: {
          ...part.on,
          // Keyed lists move hosts without remounting, so navigation re-reads DOM order first.
          keydown(event: KeyboardEvent) {
            const current = resorted() ?? engine()
            current.parts.item(entry).on.keydown?.(event as never)
          },
        },
      }
    },
    orientation,
    disabled,
  }

  const content = createMemo(() => (
    <ToolbarContext value={context}>
      {(props as { children?: JSX.Element }).children}
    </ToolbarContext>
  ))

  const part = (): AnyPart => ({
    attrs: {
      role: 'toolbar',
      'aria-orientation': orientation() === 'vertical' ? 'vertical' : undefined,
      'data-orientation': orientation(),
      tabindex: navigable() ? undefined : -1,
    },
    on: {},
  })

  let el: HTMLElement | undefined
  const ref = (node: HTMLElement) => {
    el = node
    setRef(() => own.ref, node)
  }

  onSettled(() => {
    if (!el) return
    const nearest = el.closest('[dir]')
    const value = nearest?.getAttribute('dir') ?? el.ownerDocument.dir
    setAmbient(value === 'rtl' ? 'rtl' : 'ltr')
  })

  const Host = dynamic(() => (own.as ?? 'div') as ValidComponent)
  return (
    <Host ref={ref} {...spread(part(), { ...rest })}>
      {content()}
    </Host>
  )
}

/** Toolbar root with Button, Link, Separator, and Group parts, which require its context. */
export const Toolbar = /* @__PURE__ */ Object.assign(ToolbarRoot, {
  /** Navigable button inheriting toolbar/group disabled state. */
  Button: ToolbarButton,
  /** Navigable anchor independent of toolbar/group disabled state. */
  Link: ToolbarLink,
  /** Structural separator, perpendicular by default and outside the item registry. */
  Separator: ToolbarSeparator,
  /** Group semantics and inherited disabled policy sharing the root navigation registry. */
  Group: ToolbarGroup,
})
