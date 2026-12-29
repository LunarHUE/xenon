---
'@xenon-ui/solid': patch
---

Unmounting an open `Tooltip` or its trigger, or returning focus to its trigger during cleanup, no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5+ dev builds. The tooltip closes, `onOpenChange` can write signals, and `dispose()` removes all of its DOM.
