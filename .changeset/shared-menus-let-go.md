---
'@xenon-ui/solid': patch
---

A shared `ContextMenu`, `Menu` or `Popover` now closes and calls `onOpenChange(false)` when the trigger that opened it unmounts, for example when its row scrolls out of a `VirtualList`. It no longer marks or moves to another trigger, and a `Popover` with its own `Popover.Anchor` stays open.
