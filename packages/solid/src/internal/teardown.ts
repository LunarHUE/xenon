import { createEffect } from 'solid-js'

/**
 * Release an imperative controller when the current Solid owner is disposed.
 *
 * @remarks
 * Use this instead of onCleanup when releasing can run app event handlers, such
 * as by returning focus. Solid 2.0.5 and 2.0.6 dev builds treat writes made
 * during onCleanup as owned and reject them with REACTIVE_WRITE_IN_OWNED_SCOPE.
 * An effect's returned cleanup is imperative, so those handlers may write
 * signals. It still runs synchronously during disposal, while the DOM is
 * connected. Nothing runs on the server or if disposal precedes effects.
 */
export function onTeardown(release: () => void): void {
  createEffect(
    () => undefined,
    () => release
  )
}
