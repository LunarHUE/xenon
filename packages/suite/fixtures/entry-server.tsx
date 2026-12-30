import { generateHydrationScript, renderToStream, renderToString } from '@solidjs/web'
import { RoundOne } from './round-one'
import { DetachedTriggerFixture, type DetachedTriggerFamily } from './detached-trigger'
import { Dialogs } from './dialogs'
import { DialogControlsFixture } from './dialog-controls'
import { NonmodalViewportFixture } from './nonmodal-viewport'
import { PositioningFixture } from './positioning'
import { Popups } from './popups'
import { FloatingFixture } from './floating'
import { ToastChildrenFixture, ToastFixture, ToastGeneratedIdsFixture } from './toast'
import { CalendarFixture } from './calendar'
import { UtilityCoverage } from './utility-coverage'
import { GroupSsrFixture } from './group-ssr'
import { VirtualListFixture } from './virtual-list'
import { FieldLabelToggle } from './field-label-toggle'
import { RoutedDialogFixture } from './routed-dialog'
import { ComboboxChildrenFixture } from './combobox-children'
import { ListboxSsrFixture } from './listbox-ssr'
import { StreamingLoading } from './streaming-loading'
import { SuspendedParts } from './suspended-parts'
import { TabsPanelFixture } from './tabs-panel'
import { SsrRegistrationFixture } from './ssr-registration'
import { ShortcutHints } from './shortcut-hints'
import { RadioGroupSsr } from './radio-group-ssr'
import { PartIdsFixture } from './part-ids'
import { SelectSsrFixture, type SelectSsrVariant } from './select-ssr'
import { CommandFixture } from './command'
import { PaginationFixture } from './pagination'
import { PartChildrenFixture } from './part-children'

/**
 * Renders popup fixture HTML prefixed by the hydration script.
 * @param menuOpen - Initial menu state, false by default; match the client menu query flag.
 */
export function renderPopups(menuOpen = false) {
  return generateHydrationScript() + renderToString(() => <Popups menuOpen={menuOpen} />)
}

/**
 * Renders positioning fixture HTML prefixed by the hydration script for the positioning query flag.
 */
export function renderPositioning() {
  return generateHydrationScript() + renderToString(() => <PositioningFixture />)
}

/**
 * Renders dialog fixture HTML prefixed by the hydration script for the dialogs query flag.
 */
export function renderDialogs() {
  return generateHydrationScript() + renderToString(() => <Dialogs />)
}

/** Render an open or closed overlay with a detached trigger, through the string or stream renderer. */
export async function renderDetachedTrigger(
  family: DetachedTriggerFamily,
  before: boolean,
  stream: boolean,
  closed: boolean
) {
  const view = () => <DetachedTriggerFixture family={family} before={before} closed={closed} />
  return generateHydrationScript() + (stream ? await renderToStream(view) : renderToString(view))
}

/**
 * Renders the synchronous default fixture HTML prefixed by the hydration script.
 */
export function render() {
  return generateHydrationScript() + renderToString(() => <RoundOne />)
}

/**
 * Buffers the default fixture stream into HTML and prefixes the hydration script.
 * @param asyncContent - Include the asynchronous field fixture, false by default; match the client async query flag.
 * @returns Complete HTML after the stream resolves, not a stream for incremental delivery.
 * @throws An AggregateError if rendering reports errors through onError; other rejections propagate.
 */
export async function renderStream(asyncContent = false) {
  const errors: unknown[] = []
  const html = await renderToStream(() => <RoundOne asyncContent={asyncContent} />, {
    onError: (error) => errors.push(error),
  })
  if (errors.length) throw new AggregateError(errors, 'SSR stream failed')
  return generateHydrationScript() + html
}

/** Render the floating-family hydration fixture with matching hydration markers. */
export function renderFloating() {
  return generateHydrationScript() + renderToString(() => <FloatingFixture />)
}

/** Render the empty request-local toast provider and viewport for hydration tests. */
export function renderToast() {
  return generateHydrationScript() + renderToString(() => <ToastFixture />)
}

/**
 * Render notifications whose Title and Description have JSX children.
 * @param stream - Buffer renderToStream output instead of using renderToString.
 */
export async function renderToastChildren(stream = false) {
  const html = stream
    ? await renderToStream(() => <ToastChildrenFixture />)
    : renderToString(() => <ToastChildrenFixture />)
  return generateHydrationScript() + html
}

/**
 * Render notifications that were added without author IDs.
 * @param stream - Buffer renderToStream output instead of using renderToString.
 */
export async function renderToastGeneratedIds(stream = false) {
  const html = stream
    ? await renderToStream(() => <ToastGeneratedIdsFixture />)
    : renderToString(() => <ToastGeneratedIdsFixture />)
  return generateHydrationScript() + html
}

/** Render date-only calendars from a shared civil-day snapshot for hydration. */
export function renderCalendar() {
  return generateHydrationScript() + renderToString(() => <CalendarFixture />)
}

/** Render the focused utility SSR and hydration fixture. */
export function renderUtilityCoverage(avatarPolicy: 'no-referrer' | 'origin' = 'no-referrer') {
  return (
    generateHydrationScript() +
    renderToString(() => <UtilityCoverage avatarPolicy={avatarPolicy} />)
  )
}

export function renderGroupSsr() {
  return generateHydrationScript() + renderToString(() => <GroupSsrFixture />)
}

export function renderFieldLabelToggle() {
  return generateHydrationScript() + renderToString(() => <FieldLabelToggle />)
}

/** Render an initially open inline dialog, as a direct link to its route does. */
export function renderRoutedDialog() {
  return generateHydrationScript() + renderToString(() => <RoutedDialogFixture />)
}

/** Render an open dialog family with a custom Content ID, through the string or stream renderer. */
export async function renderDialogControls(family: string, viewport = false, stream = false) {
  const html = stream
    ? await renderToStream(() => <DialogControlsFixture family={family} viewport={viewport} />)
    : renderToString(() => <DialogControlsFixture family={family} viewport={viewport} />)
  return generateHydrationScript() + html
}

/** Render an open non-modal dialog or drawer Viewport, through the string or stream renderer. */
export async function renderNonmodalViewport(family: string, stream = false) {
  const html = stream
    ? await renderToStream(() => <NonmodalViewportFixture family={family} />)
    : renderToString(() => <NonmodalViewportFixture family={family} />)
  return generateHydrationScript() + html
}

/** Buffer a stream whose suspended parts arrive after the shell that references them. */
export async function renderSuspendedParts() {
  return generateHydrationScript() + (await renderToStream(() => <SuspendedParts />))
}

/** Render one Select shape through the string or stream renderer. */
export async function renderSelectSsr(variant: SelectSsrVariant, stream: boolean) {
  const view = () => <SelectSsrFixture variant={variant} />
  return generateHydrationScript() + (stream ? await renderToStream(view) : renderToString(view))
}

/** Render a palette with declarative items, through the streaming renderer when asked. */
export async function renderCommand(stream = false) {
  const html = stream
    ? await renderToStream(() => <CommandFixture />)
    : renderToString(() => <CommandFixture />)
  return generateHydrationScript() + html
}

/** Render parts with author IDs, through the string or stream renderer. */
export async function renderPartIds(stream: boolean) {
  const view = () => <PartIdsFixture />
  return generateHydrationScript() + (stream ? await renderToStream(view) : renderToString(view))
}

/** Render the initial virtual window before the viewport can be measured. */
export function renderVirtualList() {
  return generateHydrationScript() + renderToString(() => <VirtualListFixture />)
}

/** Render open comboboxes with explicit children, through the string or stream renderer. */
export async function renderComboboxChildren(stream = false) {
  const html = stream
    ? await renderToStream(() => <ComboboxChildrenFixture />)
    : renderToString(() => <ComboboxChildrenFixture />)
  return generateHydrationScript() + html
}

/** Render tabs whose selected panels differ in focusable content, through either renderer. */
export async function renderTabsPanel(stream = false) {
  const html = stream
    ? await renderToStream(() => <TabsPanelFixture />)
    : renderToString(() => <TabsPanelFixture />)
  return generateHydrationScript() + html
}

/** Render parts whose JSX children replace default content, through either renderer. */
export async function renderPartChildren(stream: boolean) {
  const view = () => <PartChildrenFixture />
  return generateHydrationScript() + (stream ? await renderToStream(view) : renderToString(view))
}

/** Render parts that register with their root during setup, with matching hydration markers. */
export function renderSsrRegistration() {
  return generateHydrationScript() + renderToString(() => <SsrRegistrationFixture />)
}

/** Buffer a stream of radio groups, one of whose checked items arrives after the shell. */
export async function renderRadioGroupSsr() {
  return generateHydrationScript() + (await renderToStream(() => <RadioGroupSsr />))
}

/** Render compound listboxes; the stream renderer adds one with a suspended option. */
export async function renderListboxSsr(stream = false) {
  const html = stream
    ? await renderToStream(() => <ListboxSsrFixture suspended />)
    : renderToString(() => <ListboxSsrFixture />)
  return generateHydrationScript() + html
}

/** Render Pagination with element and callback children, through the string or stream renderer. */
export async function renderPagination(stream = false) {
  const html = stream
    ? await renderToStream(() => <PaginationFixture />)
    : renderToString(() => <PaginationFixture />)
  return generateHydrationScript() + html
}

/** Render shortcut hints without a platform to detect, through the string or stream renderer. */
export async function renderShortcutHints(stream = false) {
  const html = stream
    ? await renderToStream(() => <ShortcutHints />)
    : renderToString(() => <ShortcutHints />)
  return generateHydrationScript() + html
}

/**
 * Render one part behind a Loading boundary with Solid's streaming renderer.
 * @param chunked - Keep late fragments as the separate templates a browser receives over a
 * chunked response, instead of awaiting the stream, which inlines them.
 */
export async function renderStreamingLoading(scene: string, boundary: string, chunked: boolean) {
  const errors: unknown[] = []
  const stream = renderToStream(() => <StreamingLoading scene={scene} boundary={boundary} />, {
    onError: (error) => errors.push(error),
  })
  const html = chunked
    ? await new Promise<string>((resolve) => {
        let output = ''
        stream.pipe({
          write: (chunk: string) => void (output += chunk),
          end: () => resolve(output),
        })
      })
    : await stream
  if (errors.length) throw new AggregateError(errors, 'SSR stream failed')
  return generateHydrationScript() + html
}
