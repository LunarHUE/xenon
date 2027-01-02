import { getLayerElements, subscribeLayers } from '../layer'
import { getModals, subscribeModals } from '../modal'

/** Focus and layer state that decides which keyboard shortcuts may fire. */
export interface ShortcutDocumentContext {
  /** Focused element, followed into open shadow roots, or null. */
  focus: Element | null
  /** Hosts of open Xenon layers (dialogs, popovers, menus, selects), oldest first. */
  layers: readonly Element[]
  /** Newest Xenon modal that is not exiting, else the last other native modal dialog, else null. */
  modal: Element | null
}

/** Focused element, descending through open shadow roots. */
function activeElement(document: Document): Element | null {
  let active = document.activeElement
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement
  return active === document.body ? null : active
}

/** Native modal dialogs opened outside Xenon. Engines without `:modal` report none. */
function nativeModal(document: Document, own: readonly Element[]): Element | null {
  const open = [...document.querySelectorAll('dialog[open]')].filter((el) => !own.includes(el))
  for (let index = open.length - 1; index >= 0; index--) {
    try {
      if (open[index]!.matches(':modal')) return open[index]!
    } catch {
      return null
    }
  }
  return null
}

/** Read the current shortcut context from a document. */
export function readShortcutContext(document: Document): ShortcutDocumentContext {
  const modals = getModals(document)
  return {
    focus: activeElement(document),
    layers: getLayerElements(document),
    // An exiting dialog is still natively modal, but its user already closed it.
    modal:
      modals.findLast((modal) => !modal.exiting)?.element ??
      nativeModal(
        document,
        modals.map((modal) => modal.element)
      ),
  }
}

/**
 * Call `onChange` whenever {@link readShortcutContext} may return something new:
 * focus moves, a Xenon layer or modal opens or closes, a modal starts exiting, or a
 * native dialog's open attribute changes. Several calls can arrive for one change;
 * batch them. Returns a cleanup that removes every listener and observer.
 */
export function watchShortcutContext(document: Document, onChange: () => void): () => void {
  const notify = () => onChange()
  document.addEventListener('focusin', notify, true)
  document.addEventListener('focusout', notify, true)
  const layers = subscribeLayers(document, notify)
  const modals = subscribeModals(document, notify)
  const View = document.defaultView?.MutationObserver
  const observer = View ? new View(notify) : undefined
  observer?.observe(document, { subtree: true, attributes: true, attributeFilter: ['open'] })
  return () => {
    document.removeEventListener('focusin', notify, true)
    document.removeEventListener('focusout', notify, true)
    layers()
    modals()
    observer?.disconnect()
  }
}

/** Apple platforms show ⌘ and resolve Mod to Meta; everything else uses Control. */
export function detectShortcutPlatform(document: Document): 'apple' | 'other' {
  const navigator = document.defaultView?.navigator as
    (Navigator & { userAgentData?: { platform?: string } }) | undefined
  const platform = navigator?.userAgentData?.platform || navigator?.platform || ''
  return /mac|iphone|ipad|ipod/i.test(platform) ? 'apple' : 'other'
}

/** The character each physical key types, by `KeyboardEvent.code`. */
export interface ShortcutKeyboardLayout {
  get(code: string): string | undefined
}

/**
 * Read the user's keyboard layout, for labelling shortcuts bound to a physical key.
 * Resolves to undefined where the Keyboard Map API is missing (Firefox, Safari) or
 * refused, as in an insecure context or a frame without the `keyboard-map` permission.
 */
export async function readKeyboardLayout(
  document: Document
): Promise<ShortcutKeyboardLayout | undefined> {
  const navigator = document.defaultView?.navigator as
    | (Navigator & { keyboard?: { getLayoutMap?: () => Promise<ShortcutKeyboardLayout> } })
    | undefined
  try {
    return await navigator?.keyboard?.getLayoutMap?.()
  } catch {
    return undefined
  }
}
