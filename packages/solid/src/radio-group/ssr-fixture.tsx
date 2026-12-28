import { Loading, renderToStream, renderToString } from '@solidjs/web'
import type { ComponentProps, JSX } from '@solidjs/web'
import { createMemo } from 'solid-js'
import { RadioGroup } from './index'
import type { RadioGroupProps } from './index'

/** Hosts an item can render: the three built-in kinds and a component that forwards its props. */
export type FixtureHost = 'input' | 'button' | 'div' | 'component'

/** Group options plus the item host and the values disabled on their own item. */
export interface FixtureOptions extends Pick<
  RadioGroupProps,
  'value' | 'defaultValue' | 'disabled' | 'readonly'
> {
  host?: FixtureHost
  off?: readonly string[]
}

function Forwarding(props: ComponentProps<'span'>) {
  return <span {...props} />
}

function Item(props: { value: string; options: FixtureOptions }) {
  const as = () => (props.options.host === 'component' ? Forwarding : props.options.host)
  return (
    <RadioGroup.Item
      as={as() as 'input'}
      value={props.value}
      disabled={props.options.off?.includes(props.value)}
      data-item={props.value}
    />
  )
}

function Group(props: { options: FixtureOptions; children: JSX.Element }) {
  return (
    <RadioGroup
      aria-label="Plan"
      name="plan"
      value={props.options.value}
      defaultValue={props.options.defaultValue}
      disabled={props.options.disabled}
      readonly={props.options.readonly}
    >
      {props.children}
    </RadioGroup>
  )
}

/** Serialize items a, b and c in one group. */
export function renderGroup(options: FixtureOptions): string {
  return renderToString(() => (
    <Group options={options}>
      <Item value="a" options={options} />
      <Item value="b" options={options} />
      <Item value="c" options={options} />
    </Group>
  ))
}

/** Stream items a and b in the shell, then c once its boundary resolves. */
export async function streamGroup(options: FixtureOptions): Promise<string> {
  function Late() {
    const ready = createMemo(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      return true
    })
    return <span>{ready() ? <Item value="c" options={options} /> : null}</span>
  }
  return await renderToStream(() => (
    <Group options={options}>
      <Item value="a" options={options} />
      <Item value="b" options={options} />
      <Loading fallback={<span>Loading</span>}>
        <Late />
      </Loading>
    </Group>
  ))
}
