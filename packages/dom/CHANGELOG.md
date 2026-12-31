# @xenon-ui/dom

## 0.3.4

### Patch Changes

- [#329](https://github.com/LunarHUE/xenon/pull/329) [`f2f200a`](https://github.com/LunarHUE/xenon/commit/f2f200a39051055cd890c71cdcf63b7b704200bd) Thanks [@tristendillon](https://github.com/tristendillon)! - Right-clicking outside an open ContextMenu now closes it, so right-clicking a second region no longer leaves both menus open. Layers in `@xenon-ui/dom` can opt in to the same behavior with `onContextMenuOutside`, or `closeOnContextMenuOutside` on a floating layer.

- [#350](https://github.com/LunarHUE/xenon/pull/350) [`2c06b71`](https://github.com/LunarHUE/xenon/commit/2c06b713c768fdea7ac5aa744a28119fd3f34e39) Thanks [@tristendillon](https://github.com/tristendillon)! - Closing a Dialog opened from a Popover action or `Menu.Item` returns focus to the Popover or Menu trigger when the popup has closed. Focus used to drop to `document.body`.

- [#355](https://github.com/LunarHUE/xenon/pull/355) [`675a116`](https://github.com/LunarHUE/xenon/commit/675a1163d1a1c95bf7b411ca70f26946dcaf94aa) Thanks [@tristendillon](https://github.com/tristendillon)! - A nonmodal `Popover`, or a `Combobox` with its input in the popup, moves focus back inside when it reopens during its exit transition. Before, focus stayed on the trigger, so anything typed was lost.

- [#326](https://github.com/LunarHUE/xenon/pull/326) [`8623592`](https://github.com/LunarHUE/xenon/commit/8623592722ebc015979f4dbd19e5ad1ec85d46ec) Thanks [@tristendillon](https://github.com/tristendillon)! - Focus now reaches the next control when an `onBlur` handler changes the DOM inside a dialog, drawer, popover or navigation menu. Showing a validation message on blur no longer sends focus back to the field the user just left.

- [#339](https://github.com/LunarHUE/xenon/pull/339) [`8c8775c`](https://github.com/LunarHUE/xenon/commit/8c8775c8936f2488e6c2abc20a75be32c5e85409) Thanks [@tristendillon](https://github.com/tristendillon)! - Focus now stays on a control outside a popover or menu when pressing it changes the DOM as it takes focus. Before, focus could jump back inside, such as from a tapped menu item to the submenu it just closed.

- [#349](https://github.com/LunarHUE/xenon/pull/349) [`0258411`](https://github.com/LunarHUE/xenon/commit/025841100f54725310376e634e483a2794e304cf) Thanks [@tristendillon](https://github.com/tristendillon)! - A nonmodal `Dialog` or `Drawer` moves focus back inside when it reopens during its exit transition. Before, focus stayed on the trigger, so anything typed was lost.

- [#346](https://github.com/LunarHUE/xenon/pull/346) [`983d7ae`](https://github.com/LunarHUE/xenon/commit/983d7aecdc7f5bd555c8edf60a7801a2274a7892) Thanks [@tristendillon](https://github.com/tristendillon)! - Closing a non-modal `Popover` inside a modal `Dialog` returns focus to the popover's trigger or `finalFocus`. It used to move focus to the first tab stop in the dialog.

- [#348](https://github.com/LunarHUE/xenon/pull/348) [`e8f5a0f`](https://github.com/LunarHUE/xenon/commit/e8f5a0f29d4118790416aaa1ec41fd83460c6c41) Thanks [@tristendillon](https://github.com/tristendillon)! - Closing a `Popover` returns focus to its trigger after `onOpenChange` refused an earlier close caused by focus moving outside. Focus used to drop to the page body when the user came back and pressed `Popover.Close`.

- [#360](https://github.com/LunarHUE/xenon/pull/360) [`f27a63e`](https://github.com/LunarHUE/xenon/commit/f27a63e42038233effa949e681bd378890dd56e4) Thanks [@tristendillon](https://github.com/tristendillon)! - `Popover`, `Menu` and `ContextMenu` return focus to the trigger as soon as they close, not after their exit animation. Before, focus sat on the page body until the animation ended, so a quick Enter after Escape did nothing.

- [#343](https://github.com/LunarHUE/xenon/pull/343) [`ccad2cd`](https://github.com/LunarHUE/xenon/commit/ccad2cdacb54bbe9a0cd9e9e2e8768d4080d0f66) Thanks [@tristendillon](https://github.com/tristendillon)! - Closing a `Dialog`, `AlertDialog` or `Drawer` that you opened from your own button returns focus to that button, even when the root also renders a Trigger. `createDialogController` accepts `fallbackFocus`, a target to focus when neither `finalFocus` nor the opener can take focus.

- [#340](https://github.com/LunarHUE/xenon/pull/340) [`cfd3e71`](https://github.com/LunarHUE/xenon/commit/cfd3e71e160e55b4802f30be8ba7fac9903b2917) Thanks [@tristendillon](https://github.com/tristendillon)! - Global shortcuts fire again as soon as a modal dialog or popover closes, instead of waiting for its exit animation to finish. Pressing `Command.Dialog`'s `openShortcut` during the exit reopens the palette.

- [#331](https://github.com/LunarHUE/xenon/pull/331) [`b94ac97`](https://github.com/LunarHUE/xenon/commit/b94ac975ca2ef489046661db6e3537ee36d2f2a7) Thanks [@tristendillon](https://github.com/tristendillon)! - A toast no longer stays paused when the pointer leaves it just as a Dialog closes. Its timer resumes on the next mouse or pen movement outside the viewport.

- [#344](https://github.com/LunarHUE/xenon/pull/344) [`f2f6ea4`](https://github.com/LunarHUE/xenon/commit/f2f6ea4a28126a3e0cf3fc8821d5db6fa1e88e24) Thanks [@tristendillon](https://github.com/tristendillon)! - Escape now closes a visible Tooltip before it closes the Select or Combobox, or pops the Command page, beneath it. `@xenon-ui/dom/layer` exports `hasEscapablePassLayer` so custom widgets that handle Escape themselves can do the same.

- [#333](https://github.com/LunarHUE/xenon/pull/333) [`8c8be5c`](https://github.com/LunarHUE/xenon/commit/8c8be5c60dfdbde466977d60746a5b87fa4d2753) Thanks [@tristendillon](https://github.com/tristendillon)! - An open Tooltip no longer stops an outside press from closing the Menu, Popover, Select, Combobox or Dialog beneath it, or a right click from closing a ContextMenu. Pressing a tooltip-wrapped trigger now closes the overlay that was open. `registerLayer` accepts `outsidePointer: 'pass'` and `createFloatingLayer` accepts `passOutsidePointer` for layers that should behave this way.

## 0.3.3

No changes in this release.

## 0.3.2

No changes in this release.

## 0.3.1

### Patch Changes

- [#88](https://github.com/LunarHUE/xenon/pull/88) [`4cb45c2`](https://github.com/LunarHUE/xenon/commit/4cb45c21775ef8a7edcdbff89ac5ef40e4b9f212) Thanks [@tristendillon](https://github.com/tristendillon)! - Tooltip and HoverCard no longer open when a Dialog, Drawer or Menu moves focus to their trigger after a mouse click, either as initial focus or when focus returns on close. Focus still opens them when the last input was a key press, so Tab and keyboard-opened modals work as before. `createHoverIntent` makes that decision, and falls back to `:focus-visible` before it has seen any input.

## 0.3.0

### Minor Changes

- [#80](https://github.com/LunarHUE/xenon/pull/80) [`e83fde0`](https://github.com/LunarHUE/xenon/commit/e83fde093ccce7c7ff2fdfed8a6e03ec29fe6cd9) Thanks [@tristendillon](https://github.com/tristendillon)! - A press outside an open popup now closes it even when the same press opens another, unrelated popup. Before, opening a Menu while a Popover was open left both open, and two Menus could sit side by side. This applies to every layer: Popover, Menu, ContextMenu, Menubar, NavigationMenu, Select, Combobox, and nonmodal Dialog, AlertDialog and Drawer. Layers opened from inside another still keep their ancestors open, and a press that opens nothing still closes only the newest layer. `closeOnOutside: false` and a `preventDefault()` in `onPointerOutside` keep a layer open and also keep the layers beneath it open. The fix is in `@xenon-ui/dom`'s layer registry.

### Patch Changes

- [#80](https://github.com/LunarHUE/xenon/pull/80) [`e83fde0`](https://github.com/LunarHUE/xenon/commit/e83fde093ccce7c7ff2fdfed8a6e03ec29fe6cd9) Thanks [@tristendillon](https://github.com/tristendillon)! - VirtualList and the dom virtualizer measure rows in layout pixels, so a CSS transform on an ancestor no longer changes their sizes. Inside a container scaled to 0.7, 22px rows used to measure 15.4px and overlap. At 1.3 they measured 28.6px and spread apart, and the total size and the follow check were off by the same factor. Rows now report `offsetHeight` when first measured and the border-box block size from `ResizeObserver` after that, which keeps fractional heights. SVG rows, which have no `offsetHeight`, still use `getBoundingClientRect()`.
