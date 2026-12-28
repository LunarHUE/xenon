---
'@xenon-ui/solid': patch
---

Server-rendered ToggleGroup items can now be reached with Tab before JavaScript loads. Disabled items are marked as disabled in that HTML, and `as="div"` items have `role="button"` and no `type`.
