---
'@xenon-ui/dom': patch
'@xenon-ui/solid': patch
---

An open Tooltip no longer stops an outside press from closing the Menu, Popover, Select, Combobox or Dialog beneath it, or a right click from closing a ContextMenu. Pressing a tooltip-wrapped trigger now closes the overlay that was open. `registerLayer` accepts `outsidePointer: 'pass'` and `createFloatingLayer` accepts `passOutsidePointer` for layers that should behave this way.
