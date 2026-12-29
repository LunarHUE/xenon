---
'@xenon-ui/solid': patch
---

Unmounting an open `HoverCard` or its trigger no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5+ dev builds. The card closes, `onOpenChange` can write signals, and `dispose()` removes all of its DOM.
