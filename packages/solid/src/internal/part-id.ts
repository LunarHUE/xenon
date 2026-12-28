import { isServer } from '@solidjs/web'
import { createEffect, createSignal } from 'solid-js'

/** Claims an ID for the part being created; an undefined ID restores the generated one. */
export type ClaimPartId = (read: () => string | undefined) => void

/**
 * Creates the ID other parts use to refer to one part, starting from a generated ID.
 *
 * @remarks
 * The part calls the claim while it is being created. On the client an effect keeps
 * the ID current. The server never runs effect callbacks, so there the claim applies
 * at once, and onServerClaim can correct references serialized before it. The effect
 * is created on both sides because it takes a slot in Solid's hydration keys.
 */
export function createPartId(
  generated: string,
  onServerClaim?: (generated: string, id: () => string) => void
): [id: () => string, claim: ClaimPartId] {
  const [id, setId] = createSignal(generated)
  let serverId = generated
  const claim: ClaimPartId = (read) => {
    if (isServer) {
      serverId = read() ?? generated
      if (serverId !== generated) onServerClaim?.(generated, () => serverId)
    }
    createEffect(read, (next) => {
      setId(next ?? generated)
    })
  }
  return [isServer ? () => serverId : id, claim]
}
