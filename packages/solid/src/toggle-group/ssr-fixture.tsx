import { renderToStream, renderToString } from '@solidjs/web'
import type { ValidComponent } from '@solidjs/web'
import { Toolbar } from '../toolbar'
import { ToggleGroup } from './index'

/** Group settings that change server item attributes. */
export interface ServerGroupOptions {
  as?: ValidComponent
  defaultValue?: string
  disabled?: boolean
}

function Group(props: ServerGroupOptions) {
  return (
    <ToggleGroup
      defaultValue={props.defaultValue}
      disabled={props.disabled}
      aria-label="Text alignment"
    >
      <ToggleGroup.Item as={props.as} value="left">
        Left
      </ToggleGroup.Item>
      <ToggleGroup.Item as={props.as} value="center" disabled>
        Center
      </ToggleGroup.Item>
      <ToggleGroup.Item as={props.as} value="right">
        Right
      </ToggleGroup.Item>
    </ToggleGroup>
  )
}

/** Renders three items, the middle one disabled. */
export function renderGroup(options: ServerGroupOptions): string {
  return renderToString(() => <Group {...options} />)
}

/** Buffers the same group from the streaming renderer. */
export async function streamGroup(options: ServerGroupOptions): Promise<string> {
  return await renderToStream(() => <Group {...options} />)
}

/** Renders the group with items that share a toolbar's tab stop. */
export function renderToolbarGroup(): string {
  return renderToString(() => (
    <Toolbar aria-label="Formatting">
      <Group as={Toolbar.Button} defaultValue="left" />
    </Toolbar>
  ))
}
