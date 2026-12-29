---
'@xenon-ui/solid': patch
---

Closing or unmounting a `Popover`, `Menu`, `ContextMenu`, `Menubar` or a `Combobox` with a popup input no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5 and 2.0.6 dev builds when focus returns through a handler that writes a signal. Pressing Escape in a popover now commits a `NumberField` or `TagsInput` draft there too, instead of dropping it.
