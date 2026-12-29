---
'@xenon-ui/solid': patch
---

A server-rendered `Listbox` with `Listbox.Item` children no longer carries `data-empty`, marks its disabled options with `aria-disabled` and `data-disabled`, and puts the tab stop and `data-highlighted` on the active option before hydration.
