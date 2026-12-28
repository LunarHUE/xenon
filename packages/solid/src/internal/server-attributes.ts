import { escape, resolveSSRNode, ssrAttribute } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { sharedConfig } from 'solid-js/internal'

/** The render state a Loading boundary serializes its content through. */
type RenderContext = NonNullable<typeof sharedConfig.context>

/** Deferred attributes by their serialized marker, such as ` for="xenon-field-<uuid>-0"`. */
type Attributes = Map<string, () => string>

const markers = / [^\s"=]+="(xenon-[a-z]+-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})-\d+"/g

/** Replaces markers whose namespace has attributes; other collectors' markers stay as they are. */
function replaceMarkers(html: string, find: (namespace: string) => Attributes | undefined): string {
  return html.replace(markers, (marker, namespace: string) => {
    const read = find(namespace)?.get(marker)
    return read ? read() : marker
  })
}

/** Finished collectors of each render, by namespace. */
const renders = new WeakMap<RenderContext, Map<string, Attributes>>()

/**
 * Returns the current render's finished collectors. The first call in a render also
 * makes its Loading boundaries replace those collectors' markers.
 *
 * Solid streams a suspended boundary as its own fragment, which never passes through the
 * component that created the markers in it. Fragments with pending holes are left for the
 * pass that fills them. Markers of an unfinished collector belong to a boundary that did
 * not suspend, whose output its component still finalizes.
 */
function finishedCollectors(): Map<string, Attributes> | undefined {
  // Each boundary renders with a context derived from the one around it.
  let context = sharedConfig.context
  while (context && !Object.hasOwn(context, 'resolve'))
    context = Object.getPrototypeOf(context) as RenderContext | undefined
  if (!context) return undefined
  const existing = renders.get(context)
  if (existing) return existing

  const collectors = new Map<string, Attributes>()
  renders.set(context, collectors)
  const finalize = (node: ReturnType<RenderContext['resolve']>) => {
    if (node.h?.length) return node
    const html = typeof node.t === 'string' ? node.t : node.t[0]!
    const find = (namespace: string) => collectors.get(namespace)
    if (!html.includes('="xenon-')) return node
    // Reading inside a hole lets Solid retry when an author ID is still pending.
    const replaced = () => ({ ...node, t: replaceMarkers(html, find), h: undefined, p: undefined })
    return resolveSSRNode(replaced) as typeof node
  }
  const { resolve, ssr } = context
  context.resolve = (value) => finalize(resolve(value))
  context.ssr = (template, ...values) => finalize(ssr(template, ...values))
  return collectors
}

/**
 * Creates one server-only collector of deferred attributes for a component render.
 *
 * @remarks
 * Attribute reads are deferred until native wrappers have serialized their children,
 * allowing later sibling registrations to contribute. A fresh random namespace
 * identifies temporary attribute values without changing actual element IDs.
 * Requires the server renderer's resolveSSRNode and crypto.randomUUID support.
 * This rewrites serialized template segments rather than parsing HTML or rerendering
 * children; pending holes remain under Solid's streaming lifecycle.
 *
 * @param prefix - Component part of the marker namespace, in lowercase letters.
 */
export function serverAttributes<Name extends string>(prefix: string) {
  // These are temporary serialization markers, never element IDs. A fresh namespace
  // prevents authored markup and independently rendered components from matching them.
  const namespace = `xenon-${prefix}-${crypto.randomUUID()}`
  const attributes: Attributes = new Map()
  const generatedIds = new Map<string, () => string>()
  const find = (candidate: string) => (candidate === namespace ? attributes : undefined)

  /**
   * Allocates a marker to place in one supported attribute. The reader runs during
   * finalization and must remain valid for later streaming holes and fragments. Final
   * values use Solid's attribute escaping/serialization, including omission for undefined.
   */
  const attribute = (name: Name, read: () => string | boolean | undefined): string => {
    const marker = `${namespace}-${attributes.size}`
    attributes.set(` ${name}="${marker}"`, () => ssrAttribute(name, escape(read(), true)))
    return marker
  }

  /**
   * Replaces a unique generated ID, serialized in an ID reference before its target
   * registered, with the target's final ID. Only `finish` does this, so a boundary that
   * streams separately keeps the generated ID.
   */
  const replaceGeneratedId = (name: Name, id: string, read: () => string): void => {
    generatedIds.set(ssrAttribute(name, escape(id, true)), () =>
      ssrAttribute(name, escape(read(), true))
    )
  }

  /**
   * Resolves SSR output and replaces this collector's markers in its template segments,
   * then the references that hold a generated ID. Wraps pending holes recursively and
   * copies their enumerable annotations; mutates the resolved node. Suspended Loading
   * boundaries replace markers in their own fragments from here on.
   */
  const finish = (element: unknown): JSX.Element => {
    // Use Solid's resolver rather than rendering children again or parsing HTML.
    // Preserve its template segments and pending holes so streaming still owns them.
    const node = resolveSSRNode(element) as { t: string[]; h: (() => unknown)[] }
    node.t = node.t.map((segment) => {
      segment = replaceMarkers(segment, find)
      for (const [reference, read] of generatedIds) segment = segment.replaceAll(reference, read)
      return segment
    })
    // Retain enumerable annotations carried by Solid's pending functions.
    node.h = node.h.map((hole) => Object.assign(() => finish(hole()), hole))
    finishedCollectors()?.set(namespace, attributes)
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
