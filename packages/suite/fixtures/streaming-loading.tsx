import {
  AlertDialog,
  CheckboxGroup,
  Combobox,
  Field,
  HoverCard,
  Menu,
  NavigationMenu,
  NumberField,
  Popover,
  Resizable,
  Select,
  Tooltip,
} from '@xenon-ui/solid'
import { Command } from '@xenon-ui/solid/command'
import type { JSX } from '@solidjs/web'
import { createMemo, Loading, Show, untrack } from 'solid-js'

type Wrapper = (props: { children: JSX.Element }) => JSX.Element

/** Suspends once, then renders its children. */
const Late: Wrapper = (props) => {
  const ready = createMemo(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    return true
  })
  return <Show when={ready()}>{props.children}</Show>
}
const Idle: Wrapper = (props) => <Loading fallback={<i>Loading part</i>}>{props.children}</Loading>
const LateBoundary: Wrapper = (props) => (
  <Idle>
    <Late>{props.children}</Late>
  </Idle>
)
const Plain: Wrapper = (props) => <>{props.children}</>

/** Where the wrapped part resolves: in its own streamed fragment, in an idle boundary, or inline. */
const boundaries: Record<string, Wrapper> = { late: LateBoundary, idle: Idle, none: Plain }

const items = [{ value: 'a', label: 'Apple' }]
const layout = { width: '600px', height: '100px' }

/** One scene per part that defers server attributes. P wraps the part under test. */
const scenes: Record<string, (P: Wrapper) => JSX.Element> = {
  'resizable-panel': (P) => (
    <Resizable defaultSizes={[50, 50]} style={layout}>
      <Resizable.Panel index={0}>Left</Resizable.Panel>
      <Resizable.Handle index={0} aria-label="Resize" />
      <P>
        <Resizable.Panel index={1}>
          <button onClick={(event) => (event.currentTarget.textContent = 'Clicked')}>Inside</button>
        </Resizable.Panel>
      </P>
    </Resizable>
  ),
  // The boundary wraps the panel while only the panel's content suspends.
  'resizable-panel-content': (P) => {
    const Content = P === LateBoundary ? Late : Plain
    return (
      <Resizable defaultSizes={[50, 50]} style={layout}>
        <Resizable.Panel index={0}>Left</Resizable.Panel>
        <Resizable.Handle index={0} aria-label="Resize" />
        <Idle>
          <Resizable.Panel index={1}>
            <Content>
              <button onClick={(event) => (event.currentTarget.textContent = 'Clicked')}>
                Inside
              </button>
            </Content>
          </Resizable.Panel>
        </Idle>
      </Resizable>
    )
  },
  'resizable-handle': (P) => (
    <Resizable defaultSizes={[50, 50]} style={layout}>
      <Resizable.Panel index={0}>Left</Resizable.Panel>
      <P>
        <Resizable.Handle index={0} aria-label="Resize" />
      </P>
      <Resizable.Panel index={1}>Right</Resizable.Panel>
    </Resizable>
  ),
  'field-label': (P) => (
    <Field>
      <P>
        <Field.Label>Email</Field.Label>
      </P>
      <Field.Control />
    </Field>
  ),
  'field-control': (P) => (
    <Field>
      <Field.Label>Email</Field.Label>
      <P>
        <Field.Description>Work address</Field.Description>
        <Field.Control />
      </P>
    </Field>
  ),
  'number-field-label': (P) => (
    <NumberField>
      <P>
        <NumberField.Label>Amount</NumberField.Label>
      </P>
      <NumberField.Input />
    </NumberField>
  ),
  'checkbox-group-item': (P) => (
    <CheckboxGroup>
      <CheckboxGroup.Label>Fruit</CheckboxGroup.Label>
      <P>
        <CheckboxGroup.Item value="a" aria-label="Apple" />
      </P>
    </CheckboxGroup>
  ),
  'select-trigger': (P) => (
    <Select items={items}>
      <P>
        <Select.Trigger aria-label="Fruit">
          <Select.Value placeholder="Choose" />
        </Select.Trigger>
      </P>
      <Select.Positioner>
        <Select.Content>
          <Select.Item value="a" />
        </Select.Content>
      </Select.Positioner>
    </Select>
  ),
  'combobox-input': (P) => (
    <Combobox items={items}>
      <P>
        <Combobox.Input aria-label="Fruit" />
      </P>
      <Combobox.Positioner>
        <Combobox.Content aria-label="Fruit" />
      </Combobox.Positioner>
    </Combobox>
  ),
  'command-item': (P) => (
    <Command aria-label="Palette">
      <Command.Input aria-label="Search" />
      <Command.List aria-label="Results">
        <Command.Item value="apple">Apple</Command.Item>
        <P>
          <Command.Item value="pear">Pear</Command.Item>
        </P>
      </Command.List>
    </Command>
  ),
  'popover-trigger': (P) => (
    <Popover>
      <P>
        <Popover.Trigger>Profile</Popover.Trigger>
      </P>
      <Popover.Positioner>
        <Popover.Content aria-label="Profile">Details</Popover.Content>
      </Popover.Positioner>
    </Popover>
  ),
  'popover-content': (P) => (
    <Popover defaultOpen>
      <Popover.Trigger>Profile</Popover.Trigger>
      <P>
        <Popover.Positioner>
          <Popover.Content>
            <Popover.Title>Profile</Popover.Title>
          </Popover.Content>
        </Popover.Positioner>
      </P>
    </Popover>
  ),
  'menu-trigger': (P) => (
    <Menu>
      <P>
        <Menu.Trigger>Actions</Menu.Trigger>
      </P>
      <Menu.Positioner>
        <Menu.Content>
          <Menu.Item>Copy</Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
    </Menu>
  ),
  'menu-content': (P) => (
    <Menu defaultOpen>
      <Menu.Trigger>Actions</Menu.Trigger>
      <P>
        <Menu.Positioner>
          <Menu.Content>
            <Menu.Item>Copy</Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </P>
    </Menu>
  ),
  'menu-sub-trigger': (P) => (
    <Menu defaultOpen>
      <Menu.Trigger>Actions</Menu.Trigger>
      <Menu.Positioner>
        <Menu.Content>
          <Menu.Sub>
            <P>
              <Menu.SubTrigger>Export</Menu.SubTrigger>
            </P>
            <Menu.Positioner>
              <Menu.Content>
                <Menu.Item>PDF</Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Menu.Sub>
        </Menu.Content>
      </Menu.Positioner>
    </Menu>
  ),
  'navigation-menu-trigger': (P) => (
    <NavigationMenu aria-label="Site">
      <NavigationMenu.List>
        <NavigationMenu.Item value="a">
          <P>
            <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
          </P>
          <NavigationMenu.Positioner>
            <NavigationMenu.Content>Overview</NavigationMenu.Content>
          </NavigationMenu.Positioner>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu>
  ),
  'navigation-menu-item': (P) => (
    <NavigationMenu aria-label="Site">
      <NavigationMenu.List>
        <P>
          <NavigationMenu.Item value="a">
            <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            <NavigationMenu.Positioner>
              <NavigationMenu.Content>Overview</NavigationMenu.Content>
            </NavigationMenu.Positioner>
          </NavigationMenu.Item>
        </P>
      </NavigationMenu.List>
    </NavigationMenu>
  ),
  'tooltip-trigger': (P) => (
    <>
      <p id="help">Author help</p>
      <Tooltip>
        <P>
          <Tooltip.Trigger aria-describedby="help">Save</Tooltip.Trigger>
        </P>
        <Tooltip.Positioner>
          <Tooltip.Content>Saves your changes</Tooltip.Content>
        </Tooltip.Positioner>
      </Tooltip>
    </>
  ),
  'hover-card-trigger': (P) => (
    <HoverCard>
      <P>
        <HoverCard.Trigger href="#profile">Profile</HoverCard.Trigger>
      </P>
      <HoverCard.Positioner>
        <HoverCard.Content aria-label="Profile">Details</HoverCard.Content>
      </HoverCard.Positioner>
    </HoverCard>
  ),
  'alert-dialog-content': (P) => (
    <AlertDialog>
      <AlertDialog.Trigger>Delete</AlertDialog.Trigger>
      <P>
        <AlertDialog.Content>
          <AlertDialog.Title>Delete permanently?</AlertDialog.Title>
          <AlertDialog.Cancel>Keep</AlertDialog.Cancel>
        </AlertDialog.Content>
      </P>
    </AlertDialog>
  ),
}

// Maps hold own entries only, so a name from the URL cannot reach Object.prototype.
const scenesByName = new Map(Object.entries(scenes))
const boundariesByName = new Map(Object.entries(boundaries))

/** Renders one Xenon part behind the requested Loading boundary. */
export function StreamingLoading(props: { scene: string; boundary: string }) {
  // The URL picks both once per page, so neither changes while mounted.
  const { scene, boundary } = untrack(() => ({ scene: props.scene, boundary: props.boundary }))
  const render = scenesByName.get(scene)
  const Boundary = boundariesByName.get(boundary)
  if (typeof render !== 'function') throw new Error(`Unknown scene "${scene}".`)
  if (!Boundary) throw new Error(`Unknown boundary "${boundary}".`)
  return <main>{render(Boundary)}</main>
}
