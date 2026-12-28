import { escape, resolveSSRNode, ssrAttribute } from '@solidjs/web'
import type { JSX } from '@solidjs/web'

/** Attribute names eligible for deferred serialization: ID references, roving tab stops, and collection state. */
export type Association =
  | 'id'
  | 'aria-label'
  | 'for'
  | 'aria-labelledby'
  | 'aria-describedby'
  | 'aria-controls'
  | 'aria-activedescendant'
  | 'tabindex'
  | 'aria-selected'
  | 'aria-disabled'
  | 'hidden'
  | 'data-active'
  | 'data-state'
  | 'data-selected'
  | 'data-disabled'
  | 'data-empty'

/** Solid SSR node fields preserved while finalizing association markers. */
interface ServerNode {
  /** Serialized template segments rewritten in place to contain final attributes. */
  t: string[]
  /** Pending render functions wrapped so later streamed output receives the same finalization. */
  h: (() => unknown)[]
  /** Pending promises retained unchanged for Solid's renderer. */
  p: unknown[]
}

/**
 * Creates one server-only association collector for a Field render.
 *
 * @remarks
 * Attribute reads are deferred until native wrappers have serialized their children,
 * allowing later sibling registrations to contribute IDs. A fresh random namespace
 * identifies temporary attribute values without changing actual element IDs.
 * Requires the server renderer's resolveSSRNode and crypto.randomUUID support.
 * This rewrites serialized template segments rather than parsing HTML or rerendering
 * children; pending holes remain under Solid's streaming lifecycle.
 */
export function serverAssociations() {
  // These are temporary serialization markers, never element IDs. A fresh namespace
  // prevents authored markup and independently rendered fields from matching them.
  const namespace = `xenon-field-${crypto.randomUUID()}`
  const attributes = new Map<string, () => string>()
  const generatedIds = new Map<string, () => string>()
  const markers = new RegExp(` [a-z-]+="${namespace}-\\d+"`, 'g')

  /**
   * Allocates a marker to place in one supported attribute. The reader runs during
   * finalization and must remain valid for later streaming holes. Final values use
   * Solid's attribute escaping/serialization, including omission for undefined.
   */
  const attribute = (name: Association, read: () => string | boolean | undefined): string => {
    const marker = `${namespace}-${attributes.size}`
    attributes.set(` ${name}="${marker}"`, () => ssrAttribute(name, escape(read(), true)))
    return marker
  }

  /**
   * Replaces a unique generated ID, serialized in an ID reference before its target
   * registered, with the target's final ID. Finalization never reaches a boundary that
   * streams separately, so there the reference keeps the generated ID, not a marker.
   */
  const replaceGeneratedId = (name: Association, id: string, read: () => string): void => {
    generatedIds.set(ssrAttribute(name, escape(id, true)), () =>
      ssrAttribute(name, escape(read(), true))
    )
  }

  /**
   * Resolves SSR output and replaces exact marker attributes in its template segments
   * with their current values, in one scan however many are registered. References that
   * hold a generated ID are replaced after that. Wraps pending holes
   * recursively and copies their enumerable annotations; mutates the resolved node.
   */
  const finish = (element: unknown): JSX.Element => {
    // Use Solid's resolver rather than rendering children again or parsing HTML.
    // Preserve its template segments and pending holes so streaming still owns them.
    const node = resolveSSRNode(element) as ServerNode
    node.t = node.t.map((segment) => {
      segment = segment.replace(markers, (marker) => attributes.get(marker)?.() ?? marker)
      for (const [reference, read] of generatedIds) segment = segment.replaceAll(reference, read)
      return segment
    })
    // Retain enumerable annotations carried by Solid's pending functions.
    node.h = node.h.map((hole) => Object.assign(() => finish(hole()), hole))
    return node as unknown as JSX.Element
  }

  return {
    /** Register a deferred attribute reader and return its temporary serialization value. */
    attribute,
    /** Point references that hold a generated ID at the final ID of their target. */
    replaceGeneratedId,
    /** Finalize an SSR node and arrange finalization of its later streaming holes. */
    finish,
  }
}
