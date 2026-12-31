import { setRef } from '../internal/host'
import { isServer } from '@solidjs/web'
import { createFloatingLayer } from '@xenon-ui/dom/floating-layer'
import { dynamic } from '@solidjs/web'
import type { ComponentProps, JSX, ValidComponent } from '@solidjs/web'
import {
  Show,
  createContext,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  flush,
  omit,
  onCleanup,
  onSettled,
  untrack,
  useContext,
} from 'solid-js'
import { createHydratedReference } from '../field/hydrated-reference'
import { createPositioner } from '../positioning'
import type { Positioner, PositionerOptions } from '../positioning'
import { onTeardown } from '../internal/teardown'
import { spread } from '../spread'
import { useMenu } from './context'
import type { MenuContextValue } from './context'
import { FloatingViewport } from '../internal/floating-viewport'
import type { FloatingViewportProps } from '../internal/floating-viewport'

/**
 * Native wrapper props and {@link PositionerOptions}, with fixed positioning strategy.
 * Menu context owns direction: the inherited dir option is ignored here; set dir
 * on Menu instead. Default placement is bottom/start for a root and right/start
 * for an LTR submenu or left/start for an RTL submenu.
 */
export type MenuPositionerProps = Omit<ComponentProps<'div'>, keyof PositionerOptions> &
  Omit<PositionerOptions, 'strategy'> & {}
/** Polymorphic menu surface props; the surrounding Positioner owns native presentation. */
export type MenuContentProps<T extends ValidComponent = 'div'> = Omit<ComponentProps<T>, 'as'> & {
  /** Rendered menu host, defaulting to div; custom components must forward props and ref. */
  as?: T
}
/** Positioner controller supplied to its descendant content for resolved placement hooks. */
const PositionContext = /* @__PURE__ */ createContext<
  Positioner & { setArrow(element: HTMLElement | undefined): void }
>()
/**
 * Whether an element holds the target of a finished focus or pointer event.
 * Dismissal runs after dispatch, when events from a shadow tree have lost their
 * target, so this reads focus or the pointer position from the element's own root.
 */
function holdsTarget(element: HTMLElement | undefined, event: FocusEvent | PointerEvent): boolean {
  if (!element) return false
  const root = element.getRootNode() as Document | ShadowRoot
  const target =
    'clientX' in event ? root.elementFromPoint?.(event.clientX, event.clientY) : root.activeElement
  return !!target && element.contains(target)
}
/**
 * Close this submenu and any others below the nearest ancestor holding the target.
 * A submenu whose own trigger is the target stays open. Returns false, closing
 * nothing, when the target is outside every ancestor.
 */
function closeToAncestor(context: MenuContextValue, event: FocusEvent | PointerEvent): boolean {
  let owner = context.parent
  while (owner && !holdsTarget(owner.content(), event)) owner = owner.parent
  if (!owner) return false
  for (let menu = context; menu !== owner; menu = menu.parent!) {
    if (menu !== context && holdsTarget(menu.trigger(), event)) break
    menu.change(false)
  }
  return true
}
/**
 * Renders a fixed-position manual-popover wrapper while menu presence requires it.
 *
 * @remarks
 * Anchors to the current menu trigger and defaults placement according to root or
 * submenu context. {@link createPositioner} owns coordinates and observation;
 * calculation is enabled only after native showing and while open or exiting.
 * {@link createFloatingLayer} owns native presentation and dismissal, creating
 * its focus scope only once positioned. Initial focus comes from the menu's
 * requested edge or content fallback; final focus targets its trigger according
 * to the menu's current restoration policy.
 *
 * Escape requests closure of this menu. Focus or a press that leaves a submenu for
 * an ancestor menu closes only the submenus below that ancestor. Other layer
 * dismissals close the entire menu chain without restoring focus. Native
 * presentation and positioning remain active during exit. Physical unmount disposes
 * the layer; replacing the wrapper ref disposes its previous controller. Closed
 * force-mounted wrappers remain rendered without an active native layer.
 * Children initialize on first presence and retain their logical owners across
 * popup closure, preserving uncontrolled item state. Closed lazy wrappers are
 * detached from the document. Child owner cleanup runs on author removal or
 * Positioner disposal, rather than ordinary popup closure.
 *
 * The wrapper is always a div with popover=manual. Author styles override the
 * native-popover baseline, but managed visibility and pointer-events win. Generated
 * positioning props, direction, popover mode, state, and ref override overlapping
 * wrapper props. Supply visual menu styling on Content as appropriate.
 * @throws If rendered outside Menu or Menu.Sub.
 */
export function MenuPositioner(props: MenuPositionerProps): JSX.Element {
  const context = useMenu('Menu.Positioner')
  const rest = omit(
    props as Record<string, unknown>,
    'children',
    'ref',
    'side',
    'align',
    'strategy',
    'sideOffset',
    'alignOffset',
    'flip',
    'shift',
    'collisionPadding',
    'collisionBoundary',
    'arrowPadding',
    'matchAnchorSize',
    'tether',
    'fallbackPlacements',
    'hideWhenDetached',
    'pointerEvents',
    'dir',
    'autoUpdate',
    'onPositioned',
    'onError'
  )
  const [initialized, setInitialized] = createSignal(untrack(() => context.life.present()))
  createEffect(context.life.present, (present) => {
    if (present) setInitialized(true)
  })
  /** Retain logical children while attaching and disposing physical hosting by presence. */
  function Mounted(): JSX.Element {
    const [element, setElement] = createSignal<HTMLDivElement | undefined>(undefined, {
      ownedWrite: true,
    })
    /** Native-show result prevents measuring the wrapper while it is still hidden. */
    const [shown, setShown] = createSignal(false)
    const [arrow, setArrow] = createSignal<HTMLElement | undefined>(undefined, { ownedWrite: true })
    const positioning = createPositioner({
      anchor: context.anchor,
      floating: element,
      arrow,
      enabled: () => shown() && (context.open() || context.life.status() === 'exiting'),
      options: () => ({
        strategy: 'fixed',
        sideOffset: props.sideOffset,
        alignOffset: props.alignOffset,
        flip: props.flip,
        shift: props.shift,
        collisionPadding: props.collisionPadding,
        collisionBoundary: props.collisionBoundary,
        arrowPadding: props.arrowPadding,
        matchAnchorSize: props.matchAnchorSize,
        tether: props.tether,
        fallbackPlacements: props.fallbackPlacements,
        hideWhenDetached: props.hideWhenDetached,
        pointerEvents: props.pointerEvents,
        autoUpdate: props.autoUpdate,
        onPositioned: props.onPositioned,
        onError: props.onError,
        side:
          props.side ?? (context.parent ? (context.dir() === 'rtl' ? 'left' : 'right') : 'bottom'),
        align: props.align ?? 'start',
        dir: context.dir(),
      }),
    })
    let focusedRevision = 0
    createEffect(
      () => ({
        positioned: positioning.state().positioned,
        open: context.open(),
        revision: context.focusRevision(),
      }),
      (state) => {
        if (!state.positioned || !state.open || state.revision === focusedRevision) return
        onSettled(() =>
          untrack(() => {
            if (!positioning.state().positioned || !context.open()) return
            context.refresh()
            const target = context.initial()
            target?.focus({ preventScroll: true })
            if (target && target.ownerDocument.activeElement === target)
              focusedRevision = state.revision
          })
        )
      }
    )
    let controller: ReturnType<typeof createFloatingLayer> | undefined
    let attached: HTMLElement | undefined
    /** Keep ancestors open when the interaction that left this submenu landed inside one of them. */
    const dismissOutside = (event: {
      originalEvent: FocusEvent | PointerEvent
      preventDefault(): void
    }) => {
      if (closeToAncestor(context, event.originalEvent)) event.preventDefault()
    }
    const hosting = () => ({
      present: context.life.present(),
      element: element(),
      options: {
        content: context.content(),
        parent: context.parent?.layer(),
        trigger: context.trigger(),
        branches: [...context.triggerElements(), ...context.siblingTriggers()],
        open: context.open(),
        active: context.open() || context.life.status() === 'exiting',
        positioned: positioning.state().positioned,
        initialFocus: context.initial(),
        finalFocus: context.trigger(),
        restoreFocus: context.restore(),
        closeOnContextMenuOutside: context.contextMenu,
        onPointerOutside: dismissOutside,
        onFocusOutside: dismissOutside,
        onDismiss(reason: string) {
          if (reason !== 'escape') {
            context.closeAll(false)
            return
          }
          // An ignored Menubar switch leaves focus on the trigger it asked for,
          // which the layer would otherwise preserve as deliberate outside focus.
          if (context.siblingTriggers().some((element) => element.matches(':focus')))
            context.trigger()?.focus({ preventScroll: true })
          context.close()
        },
      },
    })
    createEffect(hosting, () => {
      // Retained nested wrappers may detach before their own exit phase finishes.
      // Reconcile native hosting after DOM updates, using the latest parent layer.
      onSettled(() =>
        untrack(() => {
          // Items can move while the menu is closed, and a controlled owner opens it without a request.
          if (context.open()) context.refresh()
          const value = hosting()
          if (!value.present || !value.element?.isConnected) {
            controller?.dispose()
            controller = undefined
            attached = undefined
            context.setLayer(undefined)
            setShown(false)
            return
          }
          if (!value.element || !value.options.content) return
          const options = { ...value.options, content: value.options.content }
          if (attached !== value.element) {
            controller?.dispose()
            attached = value.element
            controller = createFloatingLayer(value.element, options)
          } else controller?.update(options)
          context.setLayer(controller?.layer)
          setShown(controller?.isShown() ?? false)
        })
      )
    })
    onTeardown(() => {
      controller?.dispose()
      context.setLayer(undefined)
    })
    /** Reset native popover defaults, retain author styling, then enforce positioning visibility. */
    const wrapperStyle = () => {
      const baseline = {
        margin: '0',
        inset: 'auto',
        border: '0',
        padding: '0',
        background: 'transparent',
        color: 'inherit',
        width: 'max-content',
        overflow: 'visible',
      }
      const visibility = positioning.positionerProps().style
      const author = props.style
      if (typeof author === 'string')
        return `margin:0;inset:auto;border:0;padding:0;background:transparent;color:inherit;width:max-content;overflow:visible;${author};visibility:${visibility.visibility};pointer-events:${visibility['pointer-events']}`
      return { ...baseline, ...author, ...visibility } as JSX.CSSProperties
    }
    const children = createMemo(() => (
      <PositionContext value={{ ...positioning, setArrow }}>{props.children}</PositionContext>
    ))
    const wrapper = createMemo(() => (
      <div
        {...rest}
        {...positioning.positionerProps()}
        style={wrapperStyle()}
        dir={context.dir()}
        popover="manual"
        data-state={context.open() ? 'open' : 'closed'}
        ref={(el) => {
          setElement(el)
          setRef(() => props.ref, el)
        }}
      >
        {children()}
      </div>
    ))
    return <Show when={context.life.present()}>{wrapper()}</Show>
  }
  return (
    <Show when={initialized()}>
      <Mounted />
    </Show>
  )
}
/**
 * Renders the menu surface inside a Menu.Positioner belonging to a menu context.
 *
 * @remarks
 * Registers a live content-ID getter until owner cleanup. The ref records the
 * content for focus, presence, and layer behavior before invoking the author ref.
 * Attributes combine core menu semantics, presence hooks, and resolved placement.
 * Generated aria-labelledby uses the trigger ID unless aria-label is truthy;
 * explicit author attributes may override generated associations and semantics.
 *
 * Keyboard handling ignores canceled events, composition, and events whose
 * nearest role=menu ancestor is another surface. Tab, including Shift+Tab, focuses
 * the root trigger, requests closure of the whole chain without restoration, and
 * flushes pending updates before native tab navigation. It does not prevent Tab's
 * default. Item navigation and activation are implemented by the item handlers.
 *
 * In submenus, ArrowLeft closes this menu and focuses its trigger; RTL uses
 * ArrowRight. This back key prevents default and stops propagation. Pointer entry
 * cancels pending hover closure for this menu and its ancestors; submenu pointer
 * leave starts the context's 200ms grace delay for crossing the trigger/content gap.
 * @throws If no menu context or enclosing Menu.Positioner is available.
 */
export function MenuContent<T extends ValidComponent = 'div'>(
  props: MenuContentProps<T>
): JSX.Element {
  const context = useMenu('Menu.Content')
  const positioning = useContext(PositionContext)
  if (!positioning) throw new Error('Menu.Content must be rendered inside <Menu.Positioner>')
  const own = props as {
    id?: string
    as?: ValidComponent
    children?: JSX.Element
    ref?: unknown
    'aria-label'?: string
  }
  const id = createUniqueId()
  const rest = omit(props as Record<string, unknown>, 'as', 'ref', 'children')
  onCleanup(context.setContentId(() => own.id ?? id))
  const labelledBy = createHydratedReference(() =>
    own['aria-label'] ? undefined : context.triggerId()
  )
  /** Compose surface attributes and boundary-level keyboard/hover handlers for spread. */
  const part = () => ({
    ...context.engine().parts.content,
    attrs: {
      ...context.engine().parts.content.attrs,
      ...context.life.part().attrs,
      'aria-labelledby': context.association('aria-labelledby', labelledBy),
      'data-side': positioning.state().side,
      'data-align': positioning.state().align,
    },
    on: {
      keydown(event: KeyboardEvent) {
        if (
          event.defaultPrevented ||
          event.isComposing ||
          (event.target as HTMLElement).closest('[role="menu"]') !== context.content()
        )
          return
        if (event.key === 'Tab') {
          let root = context
          while (root.parent) root = root.parent
          root.trigger()?.focus({ preventScroll: true })
          context.closeAll(false)
          // Remove the menu's tab stop before the browser performs native Tab navigation.
          flush()
        } else if (
          context.parent &&
          event.key === (context.dir() === 'rtl' ? 'ArrowRight' : 'ArrowLeft')
        ) {
          event.preventDefault()
          event.stopPropagation()
          context.change(false)
          context.trigger()?.focus()
        }
      },
      pointerenter() {
        context.enter()
      },
      pointerleave() {
        if (context.parent) context.leave()
      },
    },
  })
  const children = createMemo(() => own.children)
  const Host = dynamic(() => own.as ?? 'div')
  return (
    <Host
      {...spread(part(), { ...rest, id: own.id ?? id })}
      ref={(el: HTMLElement) => {
        context.setContent(el)
        setRef(() => own.ref, el)
      }}
    >
      {children()}
    </Host>
  )
}

/** Transition surface props; the enclosing menu provides lifecycle and trigger snapshots. */
export type MenuViewportProps = Omit<FloatingViewportProps, 'source'>
/**
 * Place inside Content to retain an inert DOM snapshot during trigger or payload
 * changes. Clones never register menu items or create Solid owners. See
 * {@link FloatingViewport} for CSS dimension variables and the sizing recipe.
 */
export function MenuViewport(props: MenuViewportProps): JSX.Element {
  const source = useMenu('Menu.Viewport')
  return <FloatingViewport {...props} source={source} />
}

/** Decorative arrow props. Its dimensions participate in positioner geometry. */
export type MenuArrowProps = ComponentProps<'div'> & {}
/** Registers a decorative arrow with the surrounding Menu.Positioner. */
export function MenuArrow(props: MenuArrowProps): JSX.Element {
  const positioner = useContext(PositionContext)
  if (!positioner) throw new Error('Menu.Arrow must be rendered inside Menu.Positioner')
  const rest = omit(props as Record<string, unknown>, 'children', 'ref')
  const children = createMemo(() => props.children)
  onCleanup(() => {
    if (!isServer) positioner.setArrow(undefined)
  })
  return (
    <div
      {...positioner.arrowProps()}
      {...rest}
      ref={(element) => {
        positioner.setArrow(element)
        setRef(() => props.ref, element)
      }}
    >
      {children()}
    </div>
  )
}
