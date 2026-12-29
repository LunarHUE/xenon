---
'@xenon-ui/dom': patch
'@xenon-ui/solid': patch
---

Right-clicking outside an open ContextMenu now closes it, so right-clicking a second region no longer leaves both menus open. Layers in `@xenon-ui/dom` can opt in to the same behavior with `onContextMenuOutside`, or `closeOnContextMenuOutside` on a floating layer.
