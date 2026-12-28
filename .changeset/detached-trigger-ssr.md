---
'@xenon-ui/solid': patch
---

Server-rendered triggers connected with `createHandle()` now have the same open state and ARIA references as inline triggers when their overlay starts open. Hydrating the page no longer closes an open `Tooltip` or `HoverCard`, or hides an open `Popover`, whose detached trigger comes after its root.
