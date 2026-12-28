import type { JSX } from '@solidjs/web'

/**
 * Resolve children that are either content or a callback receiving `state`. As with Solid's
 * Show, only a function that declares a parameter is the callback. A zero-argument function is
 * content, such as the accessor Loading returns. Calling that inside a tracked scope would
 * subscribe the scope to the pending value, then recreate and refetch the children on every settle.
 */
export function renderChildren<State>(
  children: JSX.Element | ((state: State) => JSX.Element),
  state: State
): JSX.Element {
  if (typeof children !== 'function' || children.length === 0) return children as JSX.Element
  return (children as (state: State) => JSX.Element)(state)
}
