/**
 * Hydrates the existing #app fixture on module evaluation, then flushes Solid.
 * Requires matching server markup and query flags: calendar takes precedence over toast, floating,
 * popups, positioning, dialogs, then the default fixture. menu applies to popups;
 * async applies to the default fixture. Flags are tested for presence, not value.
 *
 * @packageDocumentation
 */
import { hydrate } from '@solidjs/web'
import { flush } from 'solid-js'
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

const root = document.getElementById('app')!
/** Pre-hydration descendant elements; excludes the root and text/comment nodes. */
const serverNodes = [...root.querySelectorAll('*')]
/** Nonempty IDs in the original descendant order, retained for later test comparisons. */
const serverIds = serverNodes.filter((node) => node.id).map((node) => node.id)
const sliderGeometry = ['#server-slider-thumb', '#server-slider-range'].map((selector) => {
  const element = root.querySelector(selector)
  if (!element) return null
  const rect = element.getBoundingClientRect()
  return { selector, left: rect.left, top: rect.top, width: rect.width, height: rect.height }
})
if (sliderGeometry.some(Boolean)) root.dataset.sliderGeometry = JSON.stringify(sliderGeometry)
const query = new URLSearchParams(location.search)
hydrate(
  () =>
    query.has('pagination') ? (
      <PaginationFixture />
    ) : query.has('tabsPanel') ? (
      <TabsPanelFixture />
    ) : query.has('shortcutHints') ? (
      <ShortcutHints />
    ) : query.has('comboboxChildren') ? (
      <ComboboxChildrenFixture />
    ) : query.has('suspendedParts') ? (
      <SuspendedParts />
    ) : query.has('ssrRegistration') ? (
      <SsrRegistrationFixture />
    ) : query.has('toastGeneratedIds') ? (
      <ToastGeneratedIdsFixture />
    ) : query.has('toastChildren') ? (
      <ToastChildrenFixture />
    ) : query.has('selectSsr') ? (
      <SelectSsrFixture variant={query.get('selectSsr') as SelectSsrVariant} />
    ) : query.has('listboxSsr') ? (
      <ListboxSsrFixture suspended={query.has('stream')} />
    ) : query.has('command') ? (
      <CommandFixture />
    ) : query.has('partChildren') ? (
      <PartChildrenFixture />
    ) : query.has('partIds') ? (
      <PartIdsFixture />
    ) : query.has('routedDialog') ? (
      <RoutedDialogFixture />
    ) : query.has('fieldLabelToggle') ? (
      <FieldLabelToggle />
    ) : query.has('virtualList') ? (
      <VirtualListFixture />
    ) : query.has('groupSsr') ? (
      <GroupSsrFixture />
    ) : query.has('utilityCoverage') ? (
      <UtilityCoverage
        avatarPolicy={query.get('avatarPolicy') === 'origin' ? 'origin' : 'no-referrer'}
      />
    ) : query.has('calendar') ? (
      <CalendarFixture />
    ) : query.has('toast') ? (
      <ToastFixture />
    ) : query.has('floating') ? (
      <FloatingFixture />
    ) : query.has('popups') ? (
      <Popups menuOpen={query.has('menu')} />
    ) : query.has('positioning') ? (
      <PositioningFixture />
    ) : query.has('dialogs') ? (
      <Dialogs />
    ) : query.has('nonmodalViewport') ? (
      <NonmodalViewportFixture family={query.get('nonmodalViewport')!} />
    ) : query.has('dialogControls') ? (
      <DialogControlsFixture
        family={query.get('dialogControls')!}
        viewport={query.has('viewport')}
      />
    ) : query.has('detachedTrigger') ? (
      <DetachedTriggerFixture
        family={query.get('detachedTrigger') as DetachedTriggerFamily}
        before={query.get('placement') === 'before'}
        closed={query.has('closed')}
      />
    ) : query.has('radioGroupSsr') ? (
      <RadioGroupSsr />
    ) : query.has('streamingLoading') ? (
      <StreamingLoading
        scene={query.get('streamingLoading')!}
        boundary={query.get('boundary') ?? 'late'}
      />
    ) : (
      <RoundOne asyncContent={query.has('async')} />
    ),
  root
)
flush()
// Publish markers on the next frame. Containment checks element identity survival,
// not unchanged order, attributes, text, or absence of new nodes. hydrated marks
// this checkpoint only; it does not establish completion of all asynchronous work.
requestAnimationFrame(() => {
  root.dataset.preserved = String(serverNodes.every((node) => root.contains(node)))
  root.dataset.serverIds = JSON.stringify(serverIds)
  root.dataset.idsPreserved = String(
    JSON.stringify(
      [...root.querySelectorAll('*')].filter((node) => node.id).map((node) => node.id)
    ) === JSON.stringify(serverIds)
  )
  root.dataset.hydrated = 'true'
})
