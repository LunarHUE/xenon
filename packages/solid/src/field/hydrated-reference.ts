import { createSignal, isHydrating, onSettled } from 'solid-js'

/**
 * Defers an attribute that streamed server markup may have wrong, mostly ID references.
 *
 * @remarks
 * The server writes a fallback ID when the referenced part is still suspended as
 * the shell streams. While hydrating, Solid records attribute values without writing
 * them, so a client ID that is right on the first read never reaches the DOM. The
 * returned getter reads undefined until hydration settles, which leaves the server
 * attribute in place, and the change to the live value then forces the write. Outside
 * hydration it reads the live value from the start. Call it while creating the part
 * that owns the attribute.
 */
export function createHydratedReference<T = string>(
  read: () => T | undefined
): () => T | undefined {
  const [hydrating, setHydrating] = createSignal(isHydrating())
  onSettled(() => {
    setHydrating(false)
  })
  return () => (hydrating() ? undefined : read())
}
