/** Cancelable dismissal request, separate from the native pointer events. */
export interface LayerPointerOutsideEvent {
  /** Pointerup that completed the outside gesture. */
  readonly originalEvent: PointerEvent
  /** Whether this wrapper's preventDefault method has been called. */
  readonly defaultPrevented: boolean
  /** Vetoes dismissal without canceling either native pointer event. Call synchronously in the callback. */
  preventDefault(): void
}

/** Dismissal policies and callbacks for one registered layer. */
export interface LayerOptions {
  /** Active parent in the same document. Establishes portal containment, not stack order; cannot be changed by update. */
  parent?: LayerHandle
  /**
   * Dismiss on Escape or consume it without callbacks. Ignore still prevents the native default.
   * @defaultValue 'dismiss'
   */
  escape?: 'dismiss' | 'ignore'
  /**
   * Runs synchronously on uncanceled Escape before dismissal, unless ignored or composing.
   * Preventing the event default or disposing this layer vetoes dismissal. The options
   * snapshot from before this callback supplies onDismiss even if the stack changes.
   */
  onEscapeKeyDown?: (event: KeyboardEvent) => void
  /**
   * Classifies pointerdown and matching pointerup during capture. True means inside,
   * false means outside, and undefined uses element/branch/descendant containment.
   * Useful for native backdrops; does not change the handle's contains method.
   */
  isPointerInside?: (event: PointerEvent) => boolean | undefined
  /**
   * Allow outside gesture dismissal. Omission and ignore suppress both pointer callbacks
   * and shield the layers beneath. Pass also suppresses them, but lets the gesture reach
   * the layers beneath unless it touches this layer's element. Opening or closing a pass
   * layer does not affect a gesture, and the layer beneath still counts as topmost.
   * @defaultValue 'ignore'
   */
  outsidePointer?: 'dismiss' | 'ignore' | 'pass'
  /**
   * Runs in a zero-delay timer after an eligible outside pointerup. Preventing the
   * wrapper default vetoes dismissal. Native pointerdown/up cancellation, a new
   * pointerdown, or a layer disposal cancels the pending request. So does a layer
   * opened during the gesture as this layer's descendant; an unrelated one does not.
   */
  onPointerOutside?: (event: LayerPointerOutsideEvent) => void
  /**
   * Requests dismissal when a contextmenu event lands outside this layer while it is
   * topmost. Omission leaves the layer open. Ancestors that also set this count as
   * inside, so a submenu ignores right clicks on its parent menu. Runs synchronously during capture, before
   * the target can open its own menu, and never cancels the native event.
   */
  onContextMenuOutside?: (event: MouseEvent) => void
  /**
   * Requests dismissal with Escape keydown or outside pointerup. Escape is synchronous
   * and its default is prevented first; pointers run after dispatch without canceling
   * native defaults. This callback does not dispose the layer or change the DOM.
   */
  onDismiss?: (event: KeyboardEvent | PointerEvent) => void
}

/** Active registration and its containment branches; dispose when its open session ends. */
export interface LayerHandle {
  /**
   * Whether this is the newest active registration in its document, not counting
   * newer layers that pass outside pointers; false after disposal.
   */
  isTopmost(): boolean
  /**
   * Replaces all mutable options without changing parent or stack order. Omitted
   * settings reset to defaults. Pending pointer callbacks retain the pointerup
   * snapshot, while a gesture still awaiting pointerup uses updated options.
   * Does nothing after disposal.
   */
  update(options: Omit<LayerOptions, 'parent'>): void
  /**
   * Adds a same-document element to containment, including for active ancestors.
   * Repeated registrations are reference-counted; the returned release function is
   * idempotent. After disposal, returns a no-op without validating the element.
   * @throws If an active layer receives a branch from another document.
   */
  registerBranch(element: Element): () => void
  /**
   * Checks the event's composed path against this element, branches, and active
   * descendant layers. Call during dispatch; an empty path or an initial target
   * other than a same-document element returns false. False after disposal.
   */
  contains(event: Event): boolean
  /**
   * Idempotently removes this registration and its branches, invalidating pending
   * pointer work for the document. Children remain active but lose containment
   * through this parent. The final disposal releases document listeners and timers.
   */
  dispose(): void
}

/** One registration; entries remain reachable through handles and descendant parent links after disposal. */
interface Entry {
  /** Host whose ownerDocument owns this registration and whose descendants count as inside. */
  element: HTMLElement
  /** Fixed portal ancestry; inactive links stop inherited containment. */
  parent?: Entry
  /** Replaced atomically by handle updates and captured for each dismissal dispatch. */
  options: Omit<LayerOptions, 'parent'>
  /** Reference counts for additional elements treated as inside. */
  branches: Map<Element, number>
  /** Cleared before registry removal so retained handles and ancestry reject the entry. */
  active: boolean
}

/** One document's registration stack and shared event-listener lifecycle. */
interface Registry {
  /** Active entries in registration order; the final entry receives dismissal events. */
  entries: Entry[]
  /** Advances the gesture generation and clears pending pointer gestures and their timers. */
  invalidate(): void
  /** Records a layer opened during a live outside gesture; otherwise invalidates. */
  register(entry: Entry): void
  /** Releases listeners, capture/composition bookkeeping, and registry lookup after invalidation of the empty stack. */
  cleanup(): void
}

/** Shared listeners and dismissal ordering are isolated per owner document. */
const registries = new WeakMap<Document, Registry>()
/** Resolves parent handles without exposing entries through the public handle. */
const handles = new WeakMap<LayerHandle, Entry>()

/** Stack-change listeners, kept apart from registries so they outlive an empty stack. */
const stackListeners = new WeakMap<Document, Set<() => void>>()

function notifyStack(document: Document) {
  for (const listener of [...(stackListeners.get(document) ?? [])]) listener()
}

/** Host elements of the document's active layers, oldest first; the last one receives dismissals. */
export function getLayerElements(document: Document): HTMLElement[] {
  return registries.get(document)?.entries.map((entry) => entry.element) ?? []
}

/**
 * Whether Escape should close a passing layer, such as a tooltip, before anything
 * beneath it. A widget that handles Escape on its own element should leave the event
 * alone while this is true, so it can bubble to the document's layer stack. False when
 * the newest layer does not pass outside pointers, or ignores Escape.
 */
export function hasEscapablePassLayer(document: Document): boolean {
  const entry = registries.get(document)?.entries.at(-1)
  return !!entry && passes(entry) && entry.options.escape !== 'ignore'
}

/**
 * Call the listener synchronously after every layer registration or disposal in
 * the document. Adds no document listeners. Returns an idempotent unsubscribe.
 */
export function subscribeLayers(document: Document, listener: () => void): () => void {
  let listeners = stackListeners.get(document)
  if (!listeners) stackListeners.set(document, (listeners = new Set()))
  const own = () => listener()
  listeners.add(own)
  return () => {
    listeners.delete(own)
    if (!listeners.size && stackListeners.get(document) === listeners) {
      stackListeners.delete(document)
    }
  }
}

/** Pointer-only exceptions, independent of any particular overlay's lifetime. */
const pointerExclusions = new WeakMap<Document, Map<Element, number>>()

/**
 * Exempt interactions in a notification region from outside-pointer dismissal.
 *
 * @remarks
 * Does not alter focus, modal isolation, Escape handling, or layer containment.
 * Both gesture endpoints are checked, including shadow DOM composed paths.
 * Registrations are reference-counted per element and owner document. Call the
 * returned idempotent cleanup when the region unmounts. Registration itself adds
 * no document listeners and works before or after layers open.
 */
export function registerLayerPointerExclusion(element: Element): () => void {
  const document = element.ownerDocument
  let entries = pointerExclusions.get(document)
  if (!entries) pointerExclusions.set(document, (entries = new Map()))
  entries.set(element, (entries.get(element) ?? 0) + 1)
  let active = true
  return () => {
    if (!active) return
    active = false
    const count = entries.get(element) ?? 0
    if (count > 1) entries.set(element, count - 1)
    else entries.delete(element)
    if (!entries.size) pointerExclusions.delete(document)
  }
}

/** Test resolved pointer targets without canceling the native event. */
function excludedPointer(document: Document, targets: Element[]): boolean {
  const entries = pointerExclusions.get(document)
  return (
    !!entries &&
    targets.some((target) =>
      [...entries.keys()].some((element) => element === target || element.contains(target))
    )
  )
}

/** Reads same-document element targets only when the composed path begins at such an element. */
function eventTargets(event: Event, document: Document): Element[] | undefined {
  const path = event.composedPath()
  const target = path[0] as Partial<Element> | undefined
  if (target?.nodeType !== 1 || target.ownerDocument !== document) return
  return path.filter((target): target is Element => {
    const node = target as Partial<Element>
    return node.nodeType === 1 && node.ownerDocument === document
  })
}

/**
 * Uses physical hit testing when capture or text selection retargets pointerup.
 * Descends available shadow roots and follows slots/hosts to reconstruct containment.
 * Returns undefined if a retargeted endpoint cannot be hit-tested.
 */
function pointerUpTargets(
  event: PointerEvent,
  document: Document,
  captured: boolean
): Element[] | undefined {
  const targets = eventTargets(event, document)
  if (!targets) return
  const target = targets[0]
  let hit = document.elementFromPoint?.(event.clientX, event.clientY)
  // Native text selection can also retarget pointerup without reporting capture.
  // Keep the composed path when it agrees with the physical endpoint.
  if (!captured && !target?.hasPointerCapture?.(event.pointerId) && (!hit || targets.includes(hit)))
    return targets
  if (!hit) return
  while (hit.shadowRoot?.elementFromPoint) {
    const inner = hit.shadowRoot.elementFromPoint(event.clientX, event.clientY)
    if (!inner || inner === hit) break
    hit = inner
  }
  const path: Element[] = []
  let node: Element | null = hit
  while (node) {
    path.push(node)
    const root = node.getRootNode() as ShadowRoot
    node = node.assignedSlot ?? node.parentElement ?? root.host ?? null
  }
  return path
}

/** Includes portal descendants only through an uninterrupted chain of active parent entries. */
function contains(registry: Registry, entry: Entry, targets: Element[]): boolean {
  return registry.entries.some((candidate) => {
    let ancestor: Entry | undefined = candidate
    while (ancestor && ancestor !== entry) {
      if (!ancestor.active) return false
      ancestor = ancestor.parent
    }
    if (!ancestor) return false
    return targets.some(
      (target) =>
        candidate.element.contains(target) ||
        [...candidate.branches.keys()].some((branch) => branch.contains(target))
    )
  })
}

/** Whether the entry's fixed parent chain reaches the ancestor. */
function descends(entry: Entry, ancestor: Entry): boolean {
  for (let current = entry.parent; current; current = current.parent)
    if (current === ancestor) return true
  return false
}

/** One outside-started pointer gesture, from pointerdown until its dismissal timer runs. */
interface Gesture {
  /** Entries whose containment the press escaped, newest first. */
  candidates: Entry[]
  /** Pointerdown that started the gesture. */
  event: PointerEvent
  /** Registry generation at pointerdown; disposal or a new press advances it. */
  generation: number
  /** Pointerdown count at the start of the gesture. */
  press: number
  /** Layers registered while the gesture was live, usually opened by the same press. */
  opened: Entry[]
}

/** Whether outside gestures go through this entry to the ones beneath it. */
function passes(entry: Entry): boolean {
  return entry.options.outsidePointer === 'pass'
}

/** Accepts primary left-button gestures, excluding Control-click. Other modifiers are allowed. */
function primaryPointer(event: PointerEvent): boolean {
  return event.isPrimary && event.button === 0 && !event.ctrlKey
}

/**
 * Installs one bubble-phase Escape listener and capture-phase pointer/composition
 * listeners for a document. The caller stores the result and cleans it up when empty.
 */
function createRegistry(document: Document): Registry {
  const capturedPointers = new Set<number>()
  const gotpointercapture = (event: PointerEvent) => capturedPointers.add(event.pointerId)
  const lostpointercapture = (event: PointerEvent) => capturedPointers.delete(event.pointerId)
  /** Invalidates gestures across new pointerdowns, disposals, and registrations outside a gesture. */
  let generation = 0
  /** Counts pointerdowns so a dismissal sequence stops if a new press starts inside a callback. */
  let presses = 0
  const pointerTimers = new Set<ReturnType<typeof setTimeout>>()
  /**
   * The one outside-started gesture that can still dismiss, from pointerdown until its
   * timer runs. Candidates are the entries the press escaped, newest first, ending at
   * the first entry that contained it. Layers registered meanwhile are collected in opened.
   */
  let live: Gesture | undefined
  /** Matches pointerup to the pointerdown that started the live gesture. */
  let awaitingUp = false
  /**
   * Classifies one endpoint for one entry, using its classifier before containment.
   * A pass entry keeps only presses on its own element; its branches, such as a
   * tooltip trigger, belong to the page.
   */
  const outside = (entry: Entry, event: PointerEvent, targets: Element[]) =>
    passes(entry)
      ? !targets.some((target) => entry.element.contains(target))
      : !(entry.options.isPointerInside?.(event) ?? contains(registry, entry, targets))
  const pointerdown = (event: PointerEvent) => {
    registry.invalidate()
    presses++
    if (!primaryPointer(event)) return
    const targets = eventTargets(event, document)
    if (!targets || excludedPointer(document, targets)) return
    const candidates: Entry[] = []
    for (let index = registry.entries.length - 1; index >= 0; index--) {
      const entry = registry.entries[index]!
      if (!outside(entry, event, targets)) break
      candidates.push(entry)
    }
    if (!candidates.length) return
    live = { candidates, event, generation, press: presses, opened: [] }
    awaitingUp = true
  }
  const pointercancel = (event: PointerEvent) => {
    capturedPointers.delete(event.pointerId)
    if (awaitingUp && live?.event.pointerId === event.pointerId) {
      live = undefined
      awaitingUp = false
    }
  }
  /** Checks both outside endpoints, then defers cancellation checks until native dispatch finishes. */
  const pointerup = (event: PointerEvent) => {
    const captured = capturedPointers.delete(event.pointerId)
    if (!awaitingUp || !live || live.event.pointerId !== event.pointerId) return
    const gesture = live
    awaitingUp = false
    live = undefined
    if (generation !== gesture.generation || !primaryPointer(event)) return
    const targets = pointerUpTargets(event, document, captured)
    if (!targets || excludedPointer(document, targets)) return
    // Each request keeps the options from pointerup. The first entry that kept the
    // press (inside, inactive, or not dismissing) shields every entry beneath it.
    const requests: { entry: Entry; options: Entry['options'] }[] = []
    for (const entry of gesture.candidates) {
      if (passes(entry) && (!entry.active || outside(entry, event, targets))) continue
      if (!entry.active || !outside(entry, event, targets)) break
      if (entry.options.outsidePointer !== 'dismiss') break
      requests.push({ entry, options: entry.options })
    }
    if (!requests.length) return
    live = gesture
    // Wait for target and bubble handlers to cancel either native event.
    const timer = setTimeout(() => {
      pointerTimers.delete(timer)
      if (live !== gesture || generation !== gesture.generation) return
      live = undefined
      if (gesture.event.defaultPrevented || event.defaultPrevented) return
      // A press that opened an unrelated layer closes every layer it escaped. Otherwise
      // only the newest one closes, so a nested stack unwinds one press at a time.
      const opened = gesture.opened.filter((entry) => entry.active)
      for (const { entry, options } of opened.length ? requests : requests.slice(0, 1)) {
        if (presses !== gesture.press) return
        if (!entry.active) continue
        // A layer the press opened inside this one keeps it open, and so its ancestors.
        if (opened.some((child) => descends(child, entry))) return
        const before = generation
        const current = () => entry.active && generation === before && presses === gesture.press
        let prevented = false
        const outsideEvent: LayerPointerOutsideEvent = {
          originalEvent: event,
          get defaultPrevented() {
            return prevented
          },
          preventDefault() {
            prevented = true
          },
        }
        options.onPointerOutside?.(outsideEvent)
        if (!current() || prevented || gesture.event.defaultPrevented || event.defaultPrevented)
          return
        options.onDismiss?.(event)
      }
    }, 0)
    pointerTimers.add(timer)
  }
  /**
   * Uses the contextmenu event because an open native menu can swallow the pointerup
   * that a pointer gesture would wait for.
   */
  const contextmenu = (event: MouseEvent) => {
    const top = registry.entries.findLastIndex((candidate) => !passes(candidate))
    const entry = registry.entries[top]
    if (!entry?.options.onContextMenuOutside) return
    const targets = eventTargets(event, document)
    if (!targets || excludedPointer(document, targets)) return
    // Pass entries above it shield only their own element.
    const hints = registry.entries.slice(top + 1)
    if (hints.some((hint) => targets.some((target) => hint.element.contains(target)))) return
    // A submenu closes its whole chain, so a right click on a parent menu is not outside.
    for (
      let current: Entry | undefined = entry;
      current?.options.onContextMenuOutside;
      current = current.parent
    )
      if (contains(registry, current, targets)) return
    entry.options.onContextMenuOutside(event)
  }
  let composing = false
  let compositionTimer: ReturnType<typeof setTimeout> | undefined
  const start = () => {
    clearTimeout(compositionTimer)
    composing = true
  }
  /** Keeps Escape suppressed through the timer turn following compositionend. */
  const end = () => {
    clearTimeout(compositionTimer)
    compositionTimer = setTimeout(() => {
      composing = false
    }, 0)
  }
  /** Uses the initial top entry's options; callback disposal vetoes dismissal, but registering a successor does not. */
  const keydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || composing) return
    const entry = registry.entries.at(-1)
    if (!entry) return
    const options = entry.options
    if (options.escape === 'ignore') {
      event.preventDefault()
      return
    }
    options.onEscapeKeyDown?.(event)
    if (event.defaultPrevented || !entry.active) return
    event.preventDefault()
    options.onDismiss?.(event)
  }
  const registry: Registry = {
    entries: [],
    invalidate() {
      generation++
      live = undefined
      awaitingUp = false
      for (const timer of pointerTimers) clearTimeout(timer)
      pointerTimers.clear()
    },
    register(entry) {
      if (passes(entry)) return
      if (live) live.opened.push(entry)
      else registry.invalidate()
    },
    cleanup() {
      capturedPointers.clear()
      clearTimeout(compositionTimer)
      document.removeEventListener('compositionstart', start, true)
      document.removeEventListener('compositionend', end, true)
      document.removeEventListener('keydown', keydown)
      document.removeEventListener('contextmenu', contextmenu, true)
      document.removeEventListener('pointerdown', pointerdown, true)
      document.removeEventListener('pointerup', pointerup, true)
      document.removeEventListener('pointercancel', pointercancel, true)
      document.removeEventListener('gotpointercapture', gotpointercapture, true)
      document.removeEventListener('lostpointercapture', lostpointercapture, true)
      registries.delete(document)
    },
  }
  document.addEventListener('compositionstart', start, true)
  document.addEventListener('compositionend', end, true)
  document.addEventListener('keydown', keydown)
  document.addEventListener('contextmenu', contextmenu, true)
  document.addEventListener('pointerdown', pointerdown, true)
  document.addEventListener('pointerup', pointerup, true)
  document.addEventListener('pointercancel', pointercancel, true)
  document.addEventListener('gotpointercapture', gotpointercapture, true)
  document.addEventListener('lostpointercapture', lostpointercapture, true)
  return registry
}

/**
 * Registers an active layer as the newest entry in its element's owner document.
 *
 * @remarks
 * Only the top entry receives Escape. Pointer dismissal requires primary
 * left-button down and up outside the top entry, with matching pointer IDs and no
 * Control modifier; it goes to the top entry alone. When the same gesture opens a
 * layer that descends from none of them, every entry the press escaped is asked in
 * turn, newest first, stopping at the first that contains either endpoint, ignores
 * outside presses, vetoes, or is an ancestor of the new layer. A disposal during
 * the gesture cancels it. Layers that pass outside pointers are skipped throughout.
 * Callbacks use the options captured at pointerup.
 * Escape waits for bubble propagation and ignores composition until the deferred
 * composition-end reset. Registration invokes no callbacks, changes no DOM, and
 * does not move focus or lock scrolling. Keep the host in its original document
 * and dispose the handle when the open session ends.
 *
 * @throws If the supplied parent is disposed, unknown, or belongs to another document.
 * @returns A handle with a fixed parent relationship and replaceable dismissal options.
 */
export function registerLayer(element: HTMLElement, options: LayerOptions = {}): LayerHandle {
  const document = element.ownerDocument
  const parent = options.parent ? handles.get(options.parent) : undefined
  if (options.parent && (!parent?.active || parent.element.ownerDocument !== document)) {
    throw new Error('A layer parent must be active in the same document')
  }
  let registry = registries.get(document)
  if (!registry) {
    registry = createRegistry(document)
    registries.set(document, registry)
  }
  const { parent: _parent, ...initialOptions } = options
  const entry: Entry = {
    element,
    parent,
    options: initialOptions,
    branches: new Map(),
    active: true,
  }
  registry.register(entry)
  registry.entries.push(entry)
  notifyStack(document)
  const handle: LayerHandle = {
    isTopmost: () =>
      entry.active &&
      (registry.entries.at(-1) === entry ||
        registry.entries.findLast((candidate) => !passes(candidate)) === entry),
    update(next) {
      if (entry.active) entry.options = { ...next }
    },
    registerBranch(branch) {
      if (!entry.active) return () => {}
      if (branch.ownerDocument !== document) {
        throw new Error('A layer branch must belong to the same document')
      }
      entry.branches.set(branch, (entry.branches.get(branch) ?? 0) + 1)
      let released = false
      return () => {
        if (released) return
        released = true
        const count = entry.branches.get(branch) ?? 0
        if (count > 1) entry.branches.set(branch, count - 1)
        else entry.branches.delete(branch)
      }
    },
    contains(event) {
      if (!entry.active) return false
      const targets = eventTargets(event, document)
      return !!targets && contains(registry, entry, targets)
    },
    dispose() {
      if (!entry.active) return
      if (!passes(entry)) registry.invalidate()
      entry.active = false
      entry.branches.clear()
      registry.entries.splice(registry.entries.indexOf(entry), 1)
      if (registry.entries.length === 0) registry.cleanup()
      notifyStack(document)
    },
  }
  handles.set(handle, entry)
  return handle
}
