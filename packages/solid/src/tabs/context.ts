import type { AnyPart } from '@xenon-ui/core'
import type { TabsOrientation } from '@xenon-ui/core'
import { createContext, useContext } from 'solid-js'

import type { Registration } from '../internal/registration'

/** Plain state a tab publishes to its root. */
export interface TabSnapshot {
  /** Unique string key linking this tab to its panel. */
  value: string
  /** Local disabled flag, separate from the root's, used to skip keyboard destinations and click selection. */
  disabled: boolean
  /** Author ID, which the panel's aria-labelledby uses instead of the generated one. */
  id: string | undefined
}

/** Stable registration identity for one tab, holding its last published state. */
export interface TabEntry extends TabSnapshot {
  /** Forwarded host used for DOM ordering and deferred focus; null before the ref runs. */
  el: HTMLElement | null
  /** Whether the root holds this entry's state. Until then the tab renders from its own props. */
  registered: boolean
}

/** Shared registries, ID overrides, and reactive core parts for Tabs descendants. */
export interface TabsContextValue {
  /** Adds an entry and sorts known hosts by DOM order. Updates keep its identity and position, and disposal removes that identity. Server registration uses a plain array. */
  register: (entry: TabEntry, snapshot: TabSnapshot) => Registration<TabSnapshot>
  /** Reads a tab's published state, tracking the registry; undefined until it registers. */
  published: (entry: TabEntry) => TabSnapshot | undefined
  /** Stores a panel's author ID, replacing any prior claim. Claims persist until root disposal; there is no release operation. */
  claimPanelId: (value: string, id: string) => void
  /** Records whether a panel has a qualifying descendant; identical results do not publish a new map. Values persist after panel cleanup. */
  probePanel: (value: string, focusable: boolean) => void
  /** Current tablist semantics and focus-leave handler, which clears the separate navigation target. */
  listPart: () => AnyPart
  /**
   * Current tab associations, selected/disabled hooks, and navigation/selection handlers.
   * During SSR an element host gets markers for its selection attributes, which the root
   * resolves once every tab has registered. Component hosts, whose props an author may
   * read, and parts that stream after the root get real values.
   */
  tabPart: (value: string, element: boolean) => AnyPart
  /**
   * Current panel associations and hidden state; selected panels get tabindex=0 unless
   * their probe is true. SSR defers selection attributes as tabPart does.
   */
  panelPart: (value: string, element: boolean) => AnyPart
  /** Resolved arrow-navigation axis, defaulting to horizontal. */
  orientation: () => TabsOrientation
  /** Root disabled flag, OR-combined with each tab's local disabled state. */
  disabled: () => boolean
}

/** Nearest Tabs provider, or null outside a root. */
export const TabsContext = /* @__PURE__ */ createContext<TabsContextValue | null>(null)

/**
 * Requires a Tabs provider in the current Solid owner.
 * @param name - Part name included in the missing-provider error.
 * @throws If no Tabs context is available.
 */
export function useTabs(name: string): TabsContextValue {
  const context = useContext(TabsContext)
  if (!context) throw new Error(`${name} must be rendered inside a <Tabs>`)
  return context
}
