import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, onCleanup, untrack } from 'solid-js'

/**
 * Renders a trigger connected through a handle and registers it with the attached root.
 *
 * @remarks
 * The client registers in an effect, so a trigger follows roots that mount later.
 * Server effects never run, so there the trigger registers just before its view
 * renders. A server trigger whose root has not attached yet defers its view until
 * the surrounding template resolves, by when later siblings have rendered. A template
 * that resolves before the root renders, such as an earlier component with its own
 * host, still gets the detached attributes and hydration corrects them.
 * Both sides allocate the same computations to keep hydration keys equal.
 *
 * @param context - Live context of the handle's root, undefined while detached.
 * @param register - Registers the trigger with a root and returns its removal.
 * @param view - Creates the trigger host.
 */
export function renderDetachedTrigger<Context>(
  context: () => Context | null | undefined,
  register: (context: Context) => () => void,
  view: () => JSX.Element
): JSX.Element {
  // A handle also notifies when its context is unchanged. Registering again then
  // would release the active trigger, which closes hover popups and drops the anchor.
  const attached = createMemo(context)
  createEffect(attached, (value) => (value ? register(value) : undefined))
  const element = createMemo(
    () =>
      untrack(() => {
        const value = isServer ? context() : undefined
        if (value) onCleanup(register(value))
        return view()
      }),
    { lazy: isServer && !untrack(context) }
  )
  // Resolving here would render before a later sibling root attaches on the server.
  // eslint-disable-next-line solid/reactivity
  return <>{element}</>
}
