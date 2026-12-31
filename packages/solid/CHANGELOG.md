# Changelog

## 0.3.4

### Patch Changes

- [#328](https://github.com/LunarHUE/xenon/pull/328) [`751e8d6`](https://github.com/LunarHUE/xenon/commit/751e8d60402b3dc52098542a18c7934a48fa8d75) Thanks [@tristendillon](https://github.com/tristendillon)! - Unmounting `Avatar.Image` no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in development builds on Solid 2.0.5 and later.

- [#330](https://github.com/LunarHUE/xenon/pull/330) [`869047f`](https://github.com/LunarHUE/xenon/commit/869047f345cdab9a51b064cd0f646c20ae7d29dd) Thanks [@tristendillon](https://github.com/tristendillon)! - Focus and blur handlers can write signals when a Dialog, AlertDialog, Drawer or Command.Dialog closes or unmounts. Solid 2.0.6 development builds threw `REACTIVE_WRITE_IN_OWNED_SCOPE` there and dropped the update, including uncommitted NumberField and TagsInput drafts.

- [#325](https://github.com/LunarHUE/xenon/pull/325) [`189b960`](https://github.com/LunarHUE/xenon/commit/189b960a22deedb152417836ca302763bd3d5722) Thanks [@tristendillon](https://github.com/tristendillon)! - `Command.Dialog` stays open when an `onSelect` handler opens a page, through `pushPage` or controlled `pages`. Before, it closed unless the handler also called `event.preventDefault()`.

- [#335](https://github.com/LunarHUE/xenon/pull/335) [`ee18e6f`](https://github.com/LunarHUE/xenon/commit/ee18e6f9f24cd20b7cb60e541057ec993a819c34) Thanks [@tristendillon](https://github.com/tristendillon)! - `Command.Dialog` starts with a fresh query and page stack, and focuses `Command.Input`, when it reopens during its exit transition. Before, it kept the previous search text and pages.

- [#329](https://github.com/LunarHUE/xenon/pull/329) [`f2f200a`](https://github.com/LunarHUE/xenon/commit/f2f200a39051055cd890c71cdcf63b7b704200bd) Thanks [@tristendillon](https://github.com/tristendillon)! - Right-clicking outside an open ContextMenu now closes it, so right-clicking a second region no longer leaves both menus open. Layers in `@xenon-ui/dom` can opt in to the same behavior with `onContextMenuOutside`, or `closeOnContextMenuOutside` on a floating layer.

- [#337](https://github.com/LunarHUE/xenon/pull/337) [`09aea37`](https://github.com/LunarHUE/xenon/commit/09aea378991dd5f63fa519933f75995163cb9304) Thanks [@tristendillon](https://github.com/tristendillon)! - Switching between open `Menubar` menus calls `onValueChange` once with the new menu, without a `null` first. A controlled owner that rejects the new menu now keeps the current one open.

- [#357](https://github.com/LunarHUE/xenon/pull/357) [`a51f557`](https://github.com/LunarHUE/xenon/commit/a51f5574f23acdbb833af3d9accd6a97598fc996) Thanks [@tristendillon](https://github.com/tristendillon)! - Disabling an open `Select`, `Combobox` or `Tooltip`, or making an open `Select` or `Combobox` readonly, now calls `onOpenChange(false)` once. The popup no longer reopens by itself when the control is enabled again.

- [#355](https://github.com/LunarHUE/xenon/pull/355) [`675a116`](https://github.com/LunarHUE/xenon/commit/675a1163d1a1c95bf7b411ca70f26946dcaf94aa) Thanks [@tristendillon](https://github.com/tristendillon)! - A nonmodal `Popover`, or a `Combobox` with its input in the popup, moves focus back inside when it reopens during its exit transition. Before, focus stayed on the trigger, so anything typed was lost.

- [#338](https://github.com/LunarHUE/xenon/pull/338) [`6b7e381`](https://github.com/LunarHUE/xenon/commit/6b7e3814abad9b7bb8e7c9614a68efc41dd7e436) Thanks [@tristendillon](https://github.com/tristendillon)! - Unmounting an open `HoverCard` or its trigger no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5+ dev builds. The card closes, `onOpenChange` can write signals, and `dispose()` removes all of its DOM.

- [#358](https://github.com/LunarHUE/xenon/pull/358) [`8729c4e`](https://github.com/LunarHUE/xenon/commit/8729c4e2fe416a3334b5387a261858140f588ff8) Thanks [@tristendillon](https://github.com/tristendillon)! - `Popover.Trigger` and `Popover.Close` now control the surrounding `Popover` when they sit inside a `Tooltip` or `HoverCard`, including with `as` in either order. Before, they acted on the tooltip or card, so the popover never opened or closed.

- [#339](https://github.com/LunarHUE/xenon/pull/339) [`8c8775c`](https://github.com/LunarHUE/xenon/commit/8c8775c8936f2488e6c2abc20a75be32c5e85409) Thanks [@tristendillon](https://github.com/tristendillon)! - Moving from an open submenu to another item in its parent menu, or pressing that item, now closes only the submenu. Before, it closed the whole `Menu` or `Menubar` menu.

- [#342](https://github.com/LunarHUE/xenon/pull/342) [`245a36d`](https://github.com/LunarHUE/xenon/commit/245a36d7abb61c84f12e0651dded297808c567c9) Thanks [@tristendillon](https://github.com/tristendillon)! - A portaled `Select`, `Combobox`, `Menu` or non-modal `Popover` inside `<Popover modal>` now mounts within the modal popover's content. Before, it mounted on the page behind and was inert, so it ignored clicks and was hidden from assistive technology.

- [#336](https://github.com/LunarHUE/xenon/pull/336) [`4b2dd28`](https://github.com/LunarHUE/xenon/commit/4b2dd28d516991ec49b1dfc560eaabb4c1065bf3) Thanks [@tristendillon](https://github.com/tristendillon)! - A press outside a non-modal `Dialog` or `Drawer` that uses `Viewport` now reaches the page control under it as well as dismissing the overlay. Before, the full-window Viewport swallowed the press, and page controls could not be clicked before JavaScript loaded.

- [#356](https://github.com/LunarHUE/xenon/pull/356) [`7cc8e86`](https://github.com/LunarHUE/xenon/commit/7cc8e86530a142d8944aaf4939e4639e8f1f5e3d) Thanks [@tristendillon](https://github.com/tristendillon)! - Unmounting a `Menu`, `ContextMenu` or `Menubar` whose submenu started open no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5 and 2.0.6 dev builds.

- [#332](https://github.com/LunarHUE/xenon/pull/332) [`1584da1`](https://github.com/LunarHUE/xenon/commit/1584da1682f5c70038c81f0c80096d95e88b520c) Thanks [@tristendillon](https://github.com/tristendillon)! - Closing or unmounting a `Popover`, `Menu`, `ContextMenu`, `Menubar` or a `Combobox` with a popup input no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5 and 2.0.6 dev builds when focus returns through a handler that writes a signal. Pressing Escape in a popover now commits a `NumberField` or `TagsInput` draft there too, instead of dropping it.

- [#343](https://github.com/LunarHUE/xenon/pull/343) [`ccad2cd`](https://github.com/LunarHUE/xenon/commit/ccad2cdacb54bbe9a0cd9e9e2e8768d4080d0f66) Thanks [@tristendillon](https://github.com/tristendillon)! - Closing a `Dialog`, `AlertDialog` or `Drawer` that you opened from your own button returns focus to that button, even when the root also renders a Trigger. `createDialogController` accepts `fallbackFocus`, a target to focus when neither `finalFocus` nor the opener can take focus.

- [#327](https://github.com/LunarHUE/xenon/pull/327) [`cf1db37`](https://github.com/LunarHUE/xenon/commit/cf1db37f9e9f92cb313e32c22f5abc0d61b5ee48) Thanks [@tristendillon](https://github.com/tristendillon)! - Unmounting `ScrollArea.Viewport` or `ScrollArea.Content` no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5 and later dev builds. `dispose()` now empties the container instead of leaving the scroll area's DOM behind.

- [#347](https://github.com/LunarHUE/xenon/pull/347) [`6596367`](https://github.com/LunarHUE/xenon/commit/65963677802ad8340f7effd6bb9f64682a79a85f) Thanks [@tristendillon](https://github.com/tristendillon)! - Escape returns focus to the trigger of a controlled `Menu` or `Menubar` menu even when the owner ignored an earlier close or menu switch. Focus previously fell to the page body or stayed on another `Menubar` trigger.

- [#345](https://github.com/LunarHUE/xenon/pull/345) [`b5d1a03`](https://github.com/LunarHUE/xenon/commit/b5d1a0323b8a3d072cdefdba98830a483f24e801) Thanks [@tristendillon](https://github.com/tristendillon)! - A shared `ContextMenu`, `Menu` or `Popover` now closes and calls `onOpenChange(false)` when the trigger that opened it unmounts, for example when its row scrolls out of a `VirtualList`. It no longer marks or moves to another trigger, and a `Popover` with its own `Popover.Anchor` stays open.

- [#361](https://github.com/LunarHUE/xenon/pull/361) [`9292ade`](https://github.com/LunarHUE/xenon/commit/9292ade0e585ce45fda99fa3b8e4709448bdab0b) Thanks [@tristendillon](https://github.com/tristendillon)! - When several triggers share a `Popover`, `Dialog`, `AlertDialog` or `Drawer`, only the trigger that opened it now gets `data-state="open"`. The others stay `data-state="closed"`, so `[data-state=open]` styles no longer highlight every trigger.

- [#340](https://github.com/LunarHUE/xenon/pull/340) [`cfd3e71`](https://github.com/LunarHUE/xenon/commit/cfd3e71e160e55b4802f30be8ba7fac9903b2917) Thanks [@tristendillon](https://github.com/tristendillon)! - Global shortcuts fire again as soon as a modal dialog or popover closes, instead of waiting for its exit animation to finish. Pressing `Command.Dialog`'s `openShortcut` during the exit reopens the palette.

- [#354](https://github.com/LunarHUE/xenon/pull/354) [`325b8dd`](https://github.com/LunarHUE/xenon/commit/325b8dd3515111d783c34bab9e42e6df6eaaa201) Thanks [@tristendillon](https://github.com/tristendillon)! - Closing a `Dialog` opened from a toast action inside `Toast.Portal` returns focus to that action, or to the `finalFocus` you set. Before, focus dropped to the page body.

- [#344](https://github.com/LunarHUE/xenon/pull/344) [`f2f6ea4`](https://github.com/LunarHUE/xenon/commit/f2f6ea4a28126a3e0cf3fc8821d5db6fa1e88e24) Thanks [@tristendillon](https://github.com/tristendillon)! - Escape now closes a visible Tooltip before it closes the Select or Combobox, or pops the Command page, beneath it. `@xenon-ui/dom/layer` exports `hasEscapablePassLayer` so custom widgets that handle Escape themselves can do the same.

- [#333](https://github.com/LunarHUE/xenon/pull/333) [`8c8be5c`](https://github.com/LunarHUE/xenon/commit/8c8be5c60dfdbde466977d60746a5b87fa4d2753) Thanks [@tristendillon](https://github.com/tristendillon)! - An open Tooltip no longer stops an outside press from closing the Menu, Popover, Select, Combobox or Dialog beneath it, or a right click from closing a ContextMenu. Pressing a tooltip-wrapped trigger now closes the overlay that was open. `registerLayer` accepts `outsidePointer: 'pass'` and `createFloatingLayer` accepts `passOutsidePointer` for layers that should behave this way.

- [#359](https://github.com/LunarHUE/xenon/pull/359) [`8f36d6c`](https://github.com/LunarHUE/xenon/commit/8f36d6cb973407ccfba12ee5322efa595232e759) Thanks [@tristendillon](https://github.com/tristendillon)! - Unmounting an open `Tooltip` or its trigger, or returning focus to its trigger during cleanup, no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5+ dev builds. The tooltip closes, `onOpenChange` can write signals, and `dispose()` removes all of its DOM.
- Updated dependencies [[`f2f200a`](https://github.com/LunarHUE/xenon/commit/f2f200a39051055cd890c71cdcf63b7b704200bd), [`2c06b71`](https://github.com/LunarHUE/xenon/commit/2c06b713c768fdea7ac5aa744a28119fd3f34e39), [`675a116`](https://github.com/LunarHUE/xenon/commit/675a1163d1a1c95bf7b411ca70f26946dcaf94aa), [`8623592`](https://github.com/LunarHUE/xenon/commit/8623592722ebc015979f4dbd19e5ad1ec85d46ec), [`8c8775c`](https://github.com/LunarHUE/xenon/commit/8c8775c8936f2488e6c2abc20a75be32c5e85409), [`0258411`](https://github.com/LunarHUE/xenon/commit/025841100f54725310376e634e483a2794e304cf), [`983d7ae`](https://github.com/LunarHUE/xenon/commit/983d7aecdc7f5bd555c8edf60a7801a2274a7892), [`e8f5a0f`](https://github.com/LunarHUE/xenon/commit/e8f5a0f29d4118790416aaa1ec41fd83460c6c41), [`f27a63e`](https://github.com/LunarHUE/xenon/commit/f27a63e42038233effa949e681bd378890dd56e4), [`ccad2cd`](https://github.com/LunarHUE/xenon/commit/ccad2cdacb54bbe9a0cd9e9e2e8768d4080d0f66), [`cfd3e71`](https://github.com/LunarHUE/xenon/commit/cfd3e71e160e55b4802f30be8ba7fac9903b2917), [`b94ac97`](https://github.com/LunarHUE/xenon/commit/b94ac975ca2ef489046661db6e3537ee36d2f2a7), [`f2f6ea4`](https://github.com/LunarHUE/xenon/commit/f2f6ea4a28126a3e0cf3fc8821d5db6fa1e88e24), [`8c8be5c`](https://github.com/LunarHUE/xenon/commit/8c8be5c60dfdbde466977d60746a5b87fa4d2753)]:
  - @xenon-ui/dom@0.3.4
  - @xenon-ui/core@0.3.4

## 0.3.3

### Patch Changes

- [#297](https://github.com/LunarHUE/xenon/pull/297) [`9924266`](https://github.com/LunarHUE/xenon/commit/9924266d96244323795234bc38f9c4a989fc089d) Thanks [@tristendillon](https://github.com/tristendillon)! - `Combobox.Content` and `Combobox.Viewport` now create their children once instead of three times. An open Combobox with explicit items hydrates from server HTML without hydration key misses.

- [#306](https://github.com/LunarHUE/xenon/pull/306) [`3e9f4b0`](https://github.com/LunarHUE/xenon/commit/3e9f4b0293be949440b7c22107f30599a6306ed8) Thanks [@tristendillon](https://github.com/tristendillon)! - Server-rendered `Command` markup now shows the `Command.Item` children that match the query, along with their group and the highlight. `Command.Empty` stays hidden unless nothing matches.

- [#307](https://github.com/LunarHUE/xenon/pull/307) [`020276f`](https://github.com/LunarHUE/xenon/commit/020276fbaa2d53746b77b0a1584a72be1fa2d167) Thanks [@tristendillon](https://github.com/tristendillon)! - A server-rendered `Listbox` with `Listbox.Item` children no longer carries `data-empty`, marks its disabled options with `aria-disabled` and `data-disabled`, and puts the tab stop and `data-highlighted` on the active option before hydration.

- [#315](https://github.com/LunarHUE/xenon/pull/315) [`3365078`](https://github.com/LunarHUE/xenon/commit/336507802bca62e102aa8524a315eaad4c12dc69) Thanks [@tristendillon](https://github.com/tristendillon)! - Server-rendered triggers connected with `createHandle()` now have the same open state and ARIA references as inline triggers when their overlay starts open. Hydrating the page no longer closes an open `Tooltip` or `HoverCard`, or hides an open `Popover`, whose detached trigger comes after its root.

- [#317](https://github.com/LunarHUE/xenon/pull/317) [`4f94ee2`](https://github.com/LunarHUE/xenon/commit/4f94ee2926b3bc3eb5251ca8437bef69167b994a) Thanks [@tristendillon](https://github.com/tristendillon)! - Server-rendered Dialog, AlertDialog and Drawer triggers now set `aria-controls` to the `id` you pass to `Content`. Before, it pointed at a generated ID that wasn't on the page until hydration.

- [#310](https://github.com/LunarHUE/xenon/pull/310) [`ff9873a`](https://github.com/LunarHUE/xenon/commit/ff9873a44284558295ca6b24b30c67d5fc937deb) Thanks [@tristendillon](https://github.com/tristendillon)! - Server-rendered shortcut hints now switch to Apple keys after hydrating on a Mac or iOS device. `aria-keyshortcuts` on `Command.Item` and the `createShortcut` handle's `keys`, `label` and `ariaKeyshortcuts` match the key that fires, instead of staying on `Control`.

- [#316](https://github.com/LunarHUE/xenon/pull/316) [`313047d`](https://github.com/LunarHUE/xenon/commit/313047d0a9d4e1ce2eb647d536dfb1034d1767b6) Thanks [@tristendillon](https://github.com/tristendillon)! - `useShortcuts().list()` and a `createShortcut` handle's `active()` now start empty and false while hydrating, as on the server, then show the live shortcuts. Server-rendered help lists no longer log hydration key misses or lose rows, and attributes bound to `active()` no longer stay `false`.

- [#321](https://github.com/LunarHUE/xenon/pull/321) [`a2301b0`](https://github.com/LunarHUE/xenon/commit/a2301b003097a8814f95119047e059e7162af250) Thanks [@tristendillon](https://github.com/tristendillon)! - A server-rendered disabled `Tabs.Tab` that becomes enabled while the page hydrates, such as from `onSettled`, no longer keeps `data-disabled` and its disabled styling.

- [#313](https://github.com/LunarHUE/xenon/pull/313) [`c8aa0ae`](https://github.com/LunarHUE/xenon/commit/c8aa0ae0c36122f92495f467c48f8556d54af4da) Thanks [@tristendillon](https://github.com/tristendillon)! - Server-rendered Tabs whose selected value has no tab now show the first enabled tab and its panel, as a client render does. Hydration no longer leaves a second panel visible or a second tab selected, including when a tab streams in late.

- [#304](https://github.com/LunarHUE/xenon/pull/304) [`3051607`](https://github.com/LunarHUE/xenon/commit/3051607ea3a5559647af9d717575b49953c1fdb2) Thanks [@tristendillon](https://github.com/tristendillon)! - A server-rendered `Tabs.Panel` with focusable content no longer keeps `tabindex="0"` after hydration, so Tab moves from the selected tab straight to that content.

- [#298](https://github.com/LunarHUE/xenon/pull/298) [`9b60227`](https://github.com/LunarHUE/xenon/commit/9b602276f40d509b265d1e76b4313275dbc00c08) Thanks [@tristendillon](https://github.com/tristendillon)! - Render `<Loading>` passed directly as children to Combobox.Content, Combobox.Viewport and the Popover, HoverCard, Tooltip, Dialog, AlertDialog, Drawer, Menu, ContextMenu, Calendar, RangeCalendar, Pagination and TagsInput roots, instead of refetching in a loop. A children callback on these parts must declare its parameter, since a function whose `length` is 0 is now rendered as content.

- [#312](https://github.com/LunarHUE/xenon/pull/312) [`45f7813`](https://github.com/LunarHUE/xenon/commit/45f78134ff86c0766ac53a71e666ba971d0af5a4) Thanks [@tristendillon](https://github.com/tristendillon)! - Calendar and RangeCalendar parts, `Editable.Preview` and `Toast.Action` now create their JSX children once instead of two or three times. Server-rendered custom calendar grids, previews and toast actions hydrate without hydration key misses.

- [#301](https://github.com/LunarHUE/xenon/pull/301) [`d63e8aa`](https://github.com/LunarHUE/xenon/commit/d63e8aa108d00a11c8594fded3d35020cfa338f2) Thanks [@tristendillon](https://github.com/tristendillon)! - Server rendering Select, Combobox, Menubar, a virtual Command or Listbox, or an overlay with a `handle` no longer logs Solid's `[SERVER_WRITE]` warning. The server HTML is the same as before.

- [#305](https://github.com/LunarHUE/xenon/pull/305) [`8e24bf7`](https://github.com/LunarHUE/xenon/commit/8e24bf7cc92761162d555e937b7903c6747681fa) Thanks [@tristendillon](https://github.com/tristendillon)! - Server-rendered RadioGroup items are now keyboard reachable before hydration, with Tab landing on the checked radio or the first enabled one. Disabled items render `disabled` or `aria-disabled` in the server HTML, so they can't be selected before hydration.

- [#308](https://github.com/LunarHUE/xenon/pull/308) [`f0095f7`](https://github.com/LunarHUE/xenon/commit/f0095f755a9b8afece6a2ed6acf9564f4f09a77c) Thanks [@tristendillon](https://github.com/tristendillon)! - Point `ScrollArea.Scrollbar`'s `aria-controls` at a Viewport with a custom `id` when the Scrollbar comes first in server HTML, and after hydration when the Viewport suspends inside `<Loading>` during streaming SSR.

- [#303](https://github.com/LunarHUE/xenon/pull/303) [`09d7aa2`](https://github.com/LunarHUE/xenon/commit/09d7aa29cb380a7d0d2cf18471c377a660c35024) Thanks [@tristendillon](https://github.com/tristendillon)! - Fix server-rendered `Select` triggers that did nothing after hydration. A server-rendered `Select` with `defaultOpen` no longer throws and stops the rest of the page from updating.

- [#318](https://github.com/LunarHUE/xenon/pull/318) [`ad931a6`](https://github.com/LunarHUE/xenon/commit/ad931a637c39b486bb315a4f5af4543848c9e4f8) Thanks [@tristendillon](https://github.com/tristendillon)! - Server-rendered Tabs, Accordion and Collapsible parts with your own `id` now point `aria-controls` and `aria-labelledby` at that `id` before hydration. Tab panels and accordion regions keep their accessible names in the server HTML.

- [#319](https://github.com/LunarHUE/xenon/pull/319) [`18b16b4`](https://github.com/LunarHUE/xenon/commit/18b16b4471bb2cc5a3977accaff9eecda28049bc) Thanks [@tristendillon](https://github.com/tristendillon)! - Fix parts that resolve inside a streamed `<Loading>` boundary keeping internal `xenon-field-*` and `xenon-resizable-*` values in their attributes after hydration. Late Resizable panels and handles work again, and late labels, triggers and popup content keep correct ARIA references.

- [#295](https://github.com/LunarHUE/xenon/pull/295) [`ad0df78`](https://github.com/LunarHUE/xenon/commit/ad0df78050fd1bc7ab0c2c710c7ce7c15a27f64f) Thanks [@tristendillon](https://github.com/tristendillon)! - Point NumberField labels and steppers, and Menu.Content's accessible name, at the right element after hydration when NumberField.Input, Menu.SubTrigger or Menu.Trigger suspends inside `<Loading>` during streaming SSR.

- [#309](https://github.com/LunarHUE/xenon/pull/309) [`661e78c`](https://github.com/LunarHUE/xenon/commit/661e78c60ae949f0e9851eccec5e1b46500794d2) Thanks [@tristendillon](https://github.com/tristendillon)! - A server-rendered toast added without an `id` now has the same generated ID in the HTML and in `record.id` after hydration. `aria-labelledby` and `aria-describedby` no longer point at missing elements when you build part IDs from `record.id`.

- [#302](https://github.com/LunarHUE/xenon/pull/302) [`046f63e`](https://github.com/LunarHUE/xenon/commit/046f63ec701e26ec509935d3c8ce1aa02b869678) Thanks [@tristendillon](https://github.com/tristendillon)! - A server-rendered toast with an element, fragment or component inside `Toast.Title` or `Toast.Description` no longer makes `hydrate()` throw and leave the page inert. Both parts now create their children once per toast instead of on every read.

- [#299](https://github.com/LunarHUE/xenon/pull/299) [`0796e9a`](https://github.com/LunarHUE/xenon/commit/0796e9ab411f05aca95f1da1aa775d35692e29bb) Thanks [@tristendillon](https://github.com/tristendillon)! - Server-rendered ToggleGroup items can now be reached with Tab before JavaScript loads. Disabled items are marked as disabled in that HTML, and `as="div"` items have `role="button"` and no `type`.
- Updated dependencies []:
  - @xenon-ui/core@0.3.3
  - @xenon-ui/dom@0.3.3

## 0.3.2

### Patch Changes

- [#92](https://github.com/LunarHUE/xenon/pull/92) [`22aa0b7`](https://github.com/LunarHUE/xenon/commit/22aa0b7bb778f23c26666b363728fcd9395c2212) Thanks [@tristendillon](https://github.com/tristendillon)! - Add optional stable-key scroll anchoring and an initial viewport size for server-rendered virtual lists. Document keyboard navigation across virtualized table rows.
- Updated dependencies
  - @xenon-ui/core@0.3.2
  - @xenon-ui/dom@0.3.2

## 0.3.1

### Patch Changes

- [#89](https://github.com/LunarHUE/xenon/pull/89) [`ab98e55`](https://github.com/LunarHUE/xenon/commit/ab98e5515a59e1ae05c29060968480bfd76b76d9) Thanks [@tristendillon](https://github.com/tristendillon)! - An open Dialog, AlertDialog or Drawer rendered inline with `Viewport` and `Content` no longer logs `[SERVER_WRITE]` during server rendering. The `id` and ARIA attributes you set on `Content` now reach the native dialog in the server HTML. Before, the server left them out.

- [#87](https://github.com/LunarHUE/xenon/pull/87) [`40032b3`](https://github.com/LunarHUE/xenon/commit/40032b3fdeaf03184087b6fe19194eb20853cf13) Thanks [@tristendillon](https://github.com/tristendillon)! - Adding a toast in the same update that unmounts an open Dialog or AlertDialog no longer throws `InvalidStateError`. `Toast.Viewport` called `showPopover()` while the closing modal had it detached from the document, which stopped later updates. The toast now shows once `Toast.Portal` moves back to the page.
- Updated dependencies [[`4cb45c2`](https://github.com/LunarHUE/xenon/commit/4cb45c21775ef8a7edcdbff89ac5ef40e4b9f212)]:
  - @xenon-ui/dom@0.3.1

## 0.3.0

### Minor Changes

- [#80](https://github.com/LunarHUE/xenon/pull/80) [`e83fde0`](https://github.com/LunarHUE/xenon/commit/e83fde093ccce7c7ff2fdfed8a6e03ec29fe6cd9) Thanks [@tristendillon](https://github.com/tristendillon)! - A press outside an open popup now closes it even when the same press opens another, unrelated popup. Before, opening a Menu while a Popover was open left both open, and two Menus could sit side by side. This applies to every layer: Popover, Menu, ContextMenu, Menubar, NavigationMenu, Select, Combobox, and nonmodal Dialog, AlertDialog and Drawer. Layers opened from inside another still keep their ancestors open, and a press that opens nothing still closes only the newest layer. `closeOnOutside: false` and a `preventDefault()` in `onPointerOutside` keep a layer open and also keep the layers beneath it open. The fix is in `@xenon-ui/dom`'s layer registry.

### Patch Changes

- [#77](https://github.com/LunarHUE/xenon/pull/77) [`ed92e67`](https://github.com/LunarHUE/xenon/commit/ed92e678dfa908b26456c5bfed156a52e02af847) Thanks [@tristendillon](https://github.com/tristendillon)! - Require the stable Solid 2 release. The `solid-js` and `@solidjs/web` peer ranges now start at `2.0.0`, so the 2.0 release candidates no longer satisfy them. Solid 2.0.0 runs ref callbacks under the owner of the component that renders the element, where the release candidates ran them with no owner, and refs passed to Xenon components follow that.

- [#80](https://github.com/LunarHUE/xenon/pull/80) [`e83fde0`](https://github.com/LunarHUE/xenon/commit/e83fde093ccce7c7ff2fdfed8a6e03ec29fe6cd9) Thanks [@tristendillon](https://github.com/tristendillon)! - VirtualList and the dom virtualizer measure rows in layout pixels, so a CSS transform on an ancestor no longer changes their sizes. Inside a container scaled to 0.7, 22px rows used to measure 15.4px and overlap. At 1.3 they measured 28.6px and spread apart, and the total size and the follow check were off by the same factor. Rows now report `offsetHeight` when first measured and the border-box block size from `ResizeObserver` after that, which keeps fractional heights. SVG rows, which have no `offsetHeight`, still use `getBoundingClientRect()`.
- Updated dependencies [[`e83fde0`](https://github.com/LunarHUE/xenon/commit/e83fde093ccce7c7ff2fdfed8a6e03ec29fe6cd9), [`e83fde0`](https://github.com/LunarHUE/xenon/commit/e83fde093ccce7c7ff2fdfed8a6e03ec29fe6cd9), [`e83fde0`](https://github.com/LunarHUE/xenon/commit/e83fde093ccce7c7ff2fdfed8a6e03ec29fe6cd9)]:
  - @xenon-ui/core@0.3.0
  - @xenon-ui/dom@0.3.0

## 0.2.9 — 2026-11-10

Built and tested against Solid 2.0.0-rc.21. No API changes. Use with
`@xenon-ui/core` 0.2.6 and `@xenon-ui/dom` 0.2.6, as before. The peer range
stays `^2.0.0-rc.14`: the compiled build imports nothing from `solid-js` or
`@solidjs/web` that rc.14 lacks.

### Fixes

- Combobox, PinInput and Slider no longer trigger Solid's
  `UNCOMMITTED_INPUT_OVERWRITTEN` dev warning (new in rc.17) when a form reset
  restores their values. They now write the restored value to the native input
  themselves before the state change.
- TagsInput writes the leftover text to the field when typing a delimiter turns
  the draft into tags. The field no longer depends on a later binding run to
  clear, and the same dev warning no longer fires.

### Tooling

- Dev dependencies move to `solid-js` and `@solidjs/web` 2.0.0-rc.21,
  `@solidjs/vite-plugin` 3.0.0-next.57 and `@solidjs/testing-library`
  1.0.0-rc.2. If you copied Xenon's Vite config, `refresh: { disabled: true }`
  is now `refresh: false`; the old spelling throws.

## 0.2.8 — 2026-11-09

Fixes and a dependency change, no API changes. Use with `@xenon-ui/core` 0.2.6
and `@xenon-ui/dom` 0.2.6; this package now depends on `^0.2.6` for both.

### Dependencies

- `@xenon-ui/dom` has no runtime dependencies. It used to install
  `@floating-ui/dom` (with `@floating-ui/core` and `@floating-ui/utils`) and
  `tabbable`. Their code is now vendored into dom, trimmed to the parts Xenon
  calls, with the upstream license notices kept in the bundle.
- Positioning runs the same code as before, Floating UI 1.8.0. Focus handling
  runs tabbable 6.5.1, one patch past the 6.5.0 that dom installed before; see
  Focus below.
- `PositioningAnchor` no longer imports Floating UI's `VirtualElement` type.
  It uses a structurally identical type, so existing virtual anchors still
  type-check.
- If your Vite config listed `tabbable` or `@floating-ui/dom` in
  `optimizeDeps.include`, remove them; they are no longer installed.

### Focus

- The vendored tabbable is updated to 6.5.1. Focus scopes, dialogs and floating
  layers now treat an element with `contenteditable="plaintext-only"`, or a
  `contenteditable` value in another case such as `TRUE`, as a tab stop in
  natural order when it has no `tabindex`. Before, they were left out of the
  Tab cycle wherever the browser reported a negative `tabIndex` for them.

### Tooltip

- No more `STRICT_READ_UNTRACKED` warnings in Solid's dev build from
  `Tooltip.Trigger`. A trigger that mounted or became disabled, and a handle
  trigger whose `Tooltip` unmounted, read the popup's active trigger and open
  state directly in an effect callback or its cleanup. Both are now untracked
  one-off reads; behavior is unchanged.

### VirtualList

- A list with `follow` that grows at its end lays its rows out once per change.
  Before, each appended row ran the item, count and range computations twice
  (Solid's attribution engine reported `EFFECT_RELAY_TEAR`): once with the new
  count at the old scroll offset, and again after the scroll controller pinned
  to the end. The pinned offset is now derived in the same update.
- `offset()` on `createVirtualizer` and `useVirtualList()` returns that derived
  offset, so while following it already shows the new end in the update where
  the count changes.

## 0.2.7 — 2026-11-09

New features, no breaking changes. Use with `@xenon-ui/core` 0.2.6 and
`@xenon-ui/dom` 0.2.5; this package now depends on `^0.2.6` and `^0.2.5`.

### Shortcuts (`@xenon-ui/solid/shortcuts`)

- A binding can name a physical key by its `KeyboardEvent.code`:
  `createShortcut('Shift+Digit1', fit)`, `Alt+KeyT`, `Mod+BracketLeft`,
  `NumpadAdd`. It fires on that key whatever character the layout or the held
  modifiers make it type, which a character binding cannot do: `Shift+1` never
  fires on a US layout, where the press types `!`. The names are the letter,
  digit, punctuation and numpad codes, matched case-insensitively.
- Modifiers on a physical key match exactly. Shift is not implied, and a press
  with AltGr held matches no physical key.
- Everything else is shared with character bindings: scopes, the modal and
  layer rules, the editable-element rule, `repeat`, sequences (`g Digit1`),
  duplicate warnings and `useShortcuts()` listings.
- Hints show the key's legend. `Shift+Digit1` renders as `Shift` `1`, reads as
  "Shift 1" and sets `aria-keyshortcuts="Shift+1"`. A digit key always shows
  its digit. A letter or punctuation key shows what the user's layout types
  there, so `Alt+KeyQ` reads `Alt` `A` on AZERTY. Chromium reports the layout
  through the Keyboard Map API. Firefox and Safari do not, and show the US
  legend unless you pass `configureShortcuts({ layout })`.
- Core: `ShortcutChord.code`, `ShortcutKeyState.code`, the `ShortcutLayout`
  type, a `layout` registry option and an optional `layout` argument on
  `formatKeys`, `formatSteps`, `formatLabel` and `ariaKeyshortcuts`. DOM:
  `readKeyboardLayout(document)`.
- Existing bindings parse and match as before. Every new name was a parse error
  until now.

### Combobox

- `activationMode="automatic"`: an arrow key in an open list selects the option
  it highlights, and navigation starts from the selected option when nothing is
  highlighted. Hover still only highlights and a click still selects. The input
  text and the popup are left alone, so the field can stay a search box. The
  default, `manual`, is the old behavior.
- `onActiveChange(value, { reason })` is now a root prop. It reports the
  highlighted value and whether the `keyboard` or the `pointer` moved it, or
  `reset` with an undefined value when the highlight is cleared.
- `onInputValueChange(value, { reason })` gains a second argument: `input` for
  typed or composed text, `selection` when choosing an option writes its label,
  `reset` when a popup search closes. A controlled search field ignores
  `selection`.
- An open list rendered inline, with Viewport and Items and no Positioner or
  Content, scrolls the highlighted option into view as Content does.
- With none of these set, nothing changes except the second callback argument.

## 0.2.6 — 2026-11-03

Bug fixes. Use with `@xenon-ui/core` 0.2.5 and `@xenon-ui/dom` 0.2.4; this
package now depends on `^0.2.5` and `^0.2.4`.

### Fixed

- Closing a Dialog while a `Toast.Portal` was mounted halted the app under
  Solid's dev build with `REACTIVE_WRITE_IN_OWNED_SCOPE`. The modal registry
  reports the new destination synchronously from the Dialog's cleanup, and
  that cleanup can run inside a computation, such as a `For` dropping a row.
  The portal's destination signals now accept owned writes. The same applied
  to `Toast.Viewport` when it was unmounted while expanded by hover or focus.
- Menu: with a submenu open, the back arrow (ArrowLeft, or ArrowRight in RTL)
  closes only that submenu and keeps focus on its trigger. Reopening a menu
  during its exit transition focuses the requested edge again. (#13, #44, #55)
- ToggleGroup and Toolbar: keyboard navigation follows document order after a
  keyed list moves items without remounting them, and disabled Toolbar items
  are skipped. (#43)
- Combobox: composed text (IME) filters and publishes once, at
  `compositionend`, and controlled owners keep the draft while composing. (#18)
- Command: item IDs encode every non-alphanumeric character, so values such as
  `a b` and `a_b` no longer collide, and keyed rows keep their identity through
  reordering. The collection callback must take `items` as a plain first
  parameter; a zero-length function is rendered as content. (#12, #26)
- Positioning: input-driven resets land in the same flush as the input change,
  without effect relay warnings, and equal snapshots do not notify readers.
  (#16)
- ScrollArea: explicit measurements share the live observer, so a measure
  request after a resize no longer reads stale metrics.
- VirtualList: the viewport height is read before a native scroll clamp is
  classified, so following the end survives viewport growth. (#36)

## 0.2.5 — 2026-10-16

Packaging only. No component behavior changes. Use with `@xenon-ui/core` 0.2.4
and `@xenon-ui/dom` 0.2.3; this package now depends on `^0.2.4` and `^0.2.3`.

### Packaging

- The `default` condition is now one compiled DOM bundle, `index.js`, with a
  one-line re-export per subpath, the same shape the `solid` condition got in
  0.2.4. 0.2.4 still shipped the old per-component tree next to the new JSX
  bundle, so the package was 3.7 MB unpacked in 448 files. It is now 1.1 MB in
  255 files: 395 KB compiled bundle, 367 KB JSX bundle, 337 KB declarations.
- No source maps ship. The JSX bundle's map alone was 1.1 MB. Core and dom
  drop theirs too.
- The runtime bundles no longer carry JSDoc; the declarations do. Pure
  annotations stay, so a consumer's production build still drops unused
  components. Importing any bundle for side effects alone retains nothing.
- The compiled bundle is not minified. Minifying strips the pure annotations
  and would turn every import into the whole library.

## 0.2.4 — 2026-10-16

Packaging only. No component behavior changes. Use with `@xenon-ui/core` 0.2.3
and `@xenon-ui/dom` 0.2.2; this package now depends on `^0.2.3` and `^0.2.2`.

### Packaging

- Under the `solid` condition the package is one JSX-preserved file,
  `src/index.jsx`, and every subpath is a one-line re-export from it. The
  bundle imports `@xenon-ui/core` and `@xenon-ui/dom` by their package roots,
  two specifiers instead of 42 subpaths. A Vite dev server with the Solid
  plugin serves this package file by file, and a page that used five
  components went from 175 module requests to 25 with no consumer config.
  `@xenon-ui/core` 0.2.3 and `@xenon-ui/dom` 0.2.2 are one bundled file each
  for the same reason.
- Context and compound-component initializers are marked pure, and Editable,
  TagsInput, HoverCard and Tooltip import Field and Popover parts directly.
  With everything in one file, a bundler kept those top-level calls and with
  them every component; a build that used only Button retained 420 kB. It
  now retains 27 kB.
- All three packages export `./package.json`.
- The README says what a Vite consumer should see in dev, and gives the two
  `optimizeDeps.include` entries that fold core and dom into `.vite/deps`.
  Vite and the Solid plugin cannot discover them on their own; see the README.

## 0.2.3 — 2026-10-12

Adds a command palette and a virtual list, and packages them so they can be
imported. Use with `@xenon-ui/core` 0.2.2 and `@xenon-ui/dom` 0.2.1; this
package now depends on `^0.2.2` and `^0.2.1`.

### Packaging

- 0.2.2 shipped the `command` and `virtual-list` modules, but its `exports` had
  no `./command` or `./virtual-list` entry, so neither could be imported. A
  turbo cache hit had restored the 0.2.2 build over a newer `dist/` without
  deleting the newer files. 0.2.2 is deprecated.
- `@xenon-ui/dom` 0.2.1 adds `./virtualizer`, which the virtual list imports.
  0.2.2 accepted any `^0.2.0` dom, and none of those had it.
- Release builds now always run without the turbo cache. A new check installs
  each packed tarball into a scratch project and imports every subpath. It
  also resolves cross-package imports and rejects stale files, and it fails
  if a version already on npm would change. It runs in CI.

### Command (`@xenon-ui/solid/command`)

- `Command` with `Input`, `List`, `Group`, `GroupHeading`, `Item`, `Shortcut`,
  `Empty`, `Loading` and `Separator`. The input is a `role="combobox"` that
  keeps DOM focus and points `aria-activedescendant` at the highlighted
  option.
- Filtering defaults to a cmdk-style fuzzy score over `value` and `keywords`.
  `filter(item, query)` replaces it (0 hides an item), and
  `shouldFilter={false}` leaves filtering to a server.
- Mounted `Command.Item` children filter in place and keep author order. Pass
  `items` to rank results instead, and render them from `Command.List`'s
  function child or `renderItem`.
- Arrow Up and Down move and wrap (`loop`), Home and End jump, Ctrl or Meta
  with an arrow jumps between groups, and Enter runs `onSelect`. Disabled
  items are skipped. Groups with no matches hide.
- `pages` is a controlled page stack. Backspace on an empty input and Escape
  pop a page, and Escape only reaches an enclosing dialog on the root page.
  `useCommand()` exposes `pushPage`, `popPage`, the query and the highlight.
- An item's `shortcut` registers through `createShortcut`, scoped to the
  palette. It is announced through `aria-keyshortcuts` and drawn by
  `Command.Shortcut`.
- A polite live region announces the result count once typing settles.
  `announce` changes the text or turns it off.
- `Command.Dialog` puts the palette in a modal Xenon dialog. `openShortcut`
  (default `Mod+K`) registers through the shortcuts package. Opening focuses
  the input, selecting closes unless the handler calls `preventDefault()` or
  opens a page, and closing returns focus.
- Data attributes: `data-active`, `data-disabled`, `data-empty` and
  `data-page`.

### Virtual list (`@xenon-ui/solid/virtual-list`)

- `createVirtualizer` over a scroll element you own, and the
  `VirtualList.Root`, `Viewport` and `Item` parts built on it. Rows can have a
  fixed size, an estimate, or a measured size through ResizeObserver.
  `overscan`, `scrollToIndex(index, { align })` and sticky group headings are
  supported. Vertical lists only for now.
- Scrolling keeps row identity, so only rows entering or leaving the range
  render.
- Rows carry `aria-setsize` and `aria-posinset`. When the focused row scrolls
  out, focus waits on the scroll container and returns when the row comes
  back.
- `follow` keeps an append-only list pinned to its end, as in a log viewer.
  Scrolling up stops following and reaching the end resumes it. Appending
  rows while not following leaves the scroll position alone.
- `Listbox` (with `items`), `Combobox.Viewport` and `Command.List` take a
  `virtual` prop. Keyboard handling works over every item, a move to an
  unmounted option scrolls it in first, and `aria-activedescendant` only
  names options that are mounted.

## 0.2.2 — 2026-10-12

Bug fixes. `@xenon-ui/core` moves to 0.2.1 with them, and this package now
depends on `^0.2.1`. DOM stays at 0.2.0.

### Packaging

- 0.2.1 on npm is incomplete: 192 of its 433 files, so imports such as
  `@xenon-ui/solid/avatar` fail to resolve. It was packed while a second build
  was deleting `dist/`. 0.2.2 ships the same source in full and 0.2.1 is
  deprecated. Upgrade from 0.2.0 or 0.2.1 straight to 0.2.2.
- The `./spread` export's default condition now points at `./spread/index.js`.
  Since 0.2.0 it named a `./spread.js` that was never built.
- Publishing now checks the packed tarball first: every `exports` target under
  every condition, every relative import in a shipped module, and README,
  LICENSE and package.json must be present.

### Overlays

- Removing an open Dialog, AlertDialog, Drawer, Popover, HoverCard or Combobox
  no longer halts Solid. Their parts cleared element signals from `onCleanup`
  without `ownedWrite`. When a list (`For`, or a router built on `mapArray`)
  removed the row holding the overlay, that cleanup ran inside the list's
  computation and Solid threw `REACTIVE_WRITE_IN_OWNED_SCOPE`. `Show` and
  ternaries dispose outside a computation, so they never hit it.
- Every element, arrow and direction signal written from `onCleanup`,
  `onSettled` or a ref callback now sets `ownedWrite`. That covers the dialog
  family, Popover, Menu, Select, Combobox, NavigationMenu and Listbox.
- A Viewport dialog opened after mount could stay hidden. Solid can build
  `Dialog.Content` twice in that flush, and the discarded copy's cleanup
  cleared the live one's element. Cleanup now clears only what it owns.

### Components

- Pagination marks only the current page's Item with `data-state="current"`.
  First, Previous, Next and Last stay `idle`.
- Slider sets `data-focus` on the focused thumb only. The root still sets it
  while any thumb has focus.
- Editable no longer puts `type="text"` on a textarea. Every part gets
  `data-empty` while the value is empty. With no value or placeholder the
  preview renders no text instead of "Edit", and keeps "Edit" as its
  `aria-label`. That empty preview has no size until it's styled, so give
  `[data-empty]` a minimum width or a visible hint, or pointer users can't
  click it.
- RangeCalendar gives a draft anchor `data-selection-start` while its preview
  is invalid. Overflow days from neighbouring months no longer get range
  flags, so side-by-side months draw the band once.
- Calendar and RangeCalendar name the paging buttons "Previous 2 months" and
  "Next 2 months" when `visibleMonths` is above 1.

### Already fixed in 0.2.1

Reported against 0.2.0, and covered by new tests here:

- Lowercase event props (`onclick` and the rest) on rc.14. `spread` emits
  `onClick`-style keys and no part writes a lowercase handler.
- `RangeCalendar.Heading` logging `STRICT_READ_UNTRACKED` in a loop. The
  heading host was rebuilt on every registration under `<Dynamic>`.

### Tests

- The suite fails any test that produces `REACTIVE_WRITE_IN_OWNED_SCOPE`,
  `STRICT_READ_UNTRACKED`, `FLUSH_IN_EFFECT_CALLBACK` or
  `LOWERCASE_EVENT_ATTRIBUTE`.

## 0.2.1 — 2026-10-12

Moves to `solid-js` and `@solidjs/web` 2.0.0-rc.14, which is now the minimum
peer version. Core and DOM stay at 0.2.0.

- Core event listeners now reach the DOM again. rc.14 only binds `on*` props
  whose third letter is uppercase and renders `onkeydown` as an attribute, so
  `spread` now emits `onKeydown`, `onFocus` and so on. Author handlers can
  still use any casing.
- Hosts are built with a hoisted `dynamic()` in place of the deprecated
  `<Dynamic>`. Under rc.14, `<Dynamic>` rebuilt its element whenever a
  sibling registered during the first render. Menubar and HoverCard triggers
  created three buttons on mount and passed two detached ones to the author's
  ref. Each host is now created once.
- Removes the rc.14 `STRICT_READ_UNTRACKED` dev warnings. Refs, Tooltip and
  HoverCard intent refreshes, Tooltip group closing and NumberField draft
  reformatting read their values untracked on purpose, and now say so.

## 0.2.0 — 2026-10-11

Adds keyboard shortcuts and the PinInput options a device-authorization code
needs. `@xenon-ui/core` and `@xenon-ui/dom` move to 0.2.0 with it, and this
package now depends on `^0.2.0` of both.

### Shortcuts (`@xenon-ui/solid/shortcuts`)

- `createShortcut(binding, handler, options)` binds a key for the owner's
  lifetime and returns `keys`, `label`, `ariaKeyshortcuts` and `active`
  accessors from the same registration, so a hint can't show a key that does
  nothing. Bindings look like `Mod+K`, `Shift+?`, `Escape`, `[` or the sequence
  `g n`. Mod is ⌘ on Apple platforms and Ctrl elsewhere.
- `ShortcutScope` ties the bindings below it to its subtree. Scoped bindings
  fire while focus is inside, or while the scope sits in the topmost layer, and
  beat global bindings for the same keys.
- `useShortcuts().list` returns the bindings that can fire right now, with
  descriptions and groups, for help overlays and hint footers.
- While a modal dialog is open only bindings scoped inside it fire. Escape
  bindings stay quiet while any Xenon layer is open, so a dialog or popover
  dismisses once.
- Plain keys such as `j` don't fire while a text field, select, contenteditable
  region or pin input slot has focus. Ctrl and ⌘ chords do.
- `configureShortcuts` overrides the detected platform or the 1000 ms sequence
  timeout.

The framework-free pieces are `createShortcutRegistry`, `parseShortcut`,
`formatKeys`, `formatSteps`, `formatLabel` and `ariaKeyshortcuts` in
`@xenon-ui/core/shortcuts`, and `readShortcutContext`, `watchShortcutContext`
and `detectShortcutPlatform` in `@xenon-ui/dom/shortcuts`.

### PinInput

- `case` (`preserve`, `upper` or `lower`) transforms typed, pasted and autofilled
  text before filtering. The displayed slots, `onValueChange` and the submitted
  value all use the transformed case. `upper` also sets
  `autocapitalize="characters"`.
- `charset` narrows accepted characters after `type` filtering, for example
  `BCDFGHJKLMNPQRSTVWXZ` for device codes.
- `autocomplete` replaces `one-time-code` on the first slot. Pass `off` for codes
  that never arrive by SMS.
- Separators between slots are plain elements. Mark them `aria-hidden="true"`;
  arrow keys, Backspace, paste and slot labels skip them.

### Compatibility notes

- Existing PinInput defaults are unchanged.
- `aria-keyshortcuts` is undefined for sequences, because ARIA reads a space in
  that attribute as alternative shortcuts.
- Server rendering uses the non-Apple key names. On a Mac the hint text changes
  to ⌘ after hydration.

## 0.1.1 — 2026-10-02

This release preserves Solid 2 host prop types and behavior across the adapter.
It is tested against `solid-js` and `@solidjs/web` 2.0.0-rc.8.

- Accept native boolean attribute values for behavior-owned `disabled`, `readonly`,
  `required`, and `autofocus`. Both `true` and `""` enable the attribute.
- Preserve ref inference for default, selected, and custom hosts. Compose consumer
  callback refs and nested ref arrays with internal refs using Solid's lifecycle.
- Compose optional handlers, functions, and bound event tuples. Preserve handler
  receivers, bound data, cancellation, event-name casing, and listener-object options.
- Preserve native `class` values and intrinsic properties. Restore NumberField host
  prop forwarding and distinguish Editable input and textarea props.
- Honor explicit attribute removal, including NumberField associations and
  Dialog/Popover naming. Keep registered IDs consistent with rendered attributes.

### Compatibility notes

- Button and input-button hosts support `button`, `submit`, and `reset`. Omitting
  `type` defaults to `button`; explicit `type={undefined}` removes the attribute.
  Removal restores the native host default: usually submission for a button in a
  form, and a text field for an input. Other hosts retain their own type meaning.
- Ref types now describe the actual host more precisely. Dialog.Content accepts a
  div-or-dialog ref because its host depends on whether it is inside a Viewport.
- `classList` compatibility is not added. Use Solid's native `class` values.
- Core and DOM dependencies remain at `^0.1.0`.
