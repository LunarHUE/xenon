---
'@xenon-ui/solid': patch
---

Unmounting `ScrollArea.Viewport` or `ScrollArea.Content` no longer throws `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2.0.5 and later dev builds. `dispose()` now empties the container instead of leaving the scroll area's DOM behind.
