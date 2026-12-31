import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
import { ToggleGroup } from '../toggle-group'
import { Toolbar } from '../toolbar'

export { generateHydrationScript, hydrate, renderToString } from '@solidjs/web'
export { flush } from 'solid-js'

export interface Controls {
  setUser(next: { id: string } | undefined): void
}

/**
 * Items whose props read an unkeyed Show condition, beside static ones. The compound
 * disabled expressions compile to getters that create memos, which take hydration keys.
 */
export function Page(props: { controls?: Controls }): JSX.Element {
  const [user, setUser] = createSignal<{ id: string } | undefined>({ id: 'ada' })
  // eslint-disable-next-line solid/reactivity -- The test reads the setter once.
  if (props.controls) props.controls.setUser = (next) => void setUser(next)
  const locked = (id: string | undefined) => id === 'locked'
  return (
    <Toolbar aria-label="Tools">
      <Toolbar.Button data-item="first">First</Toolbar.Button>
      <Show when={user()}>
        <Toolbar.Button
          data-item="button"
          disabled={!!user() && locked(user()!.id)}
          focusableWhenDisabled={false}
        >
          {user()!.id}
        </Toolbar.Button>
      </Show>
      <Toolbar.Link data-item="link" href="#target">
        Link
      </Toolbar.Link>
      <ToggleGroup aria-label="People" defaultValue="ada">
        <ToggleGroup.Item data-toggle="static" value="static">
          Static
        </ToggleGroup.Item>
        <Show when={user()}>
          <ToggleGroup.Item
            data-toggle="user"
            value={user()!.id}
            disabled={!!user() && locked(user()!.id)}
          >
            {user()!.id}
          </ToggleGroup.Item>
        </Show>
      </ToggleGroup>
    </Toolbar>
  )
}
