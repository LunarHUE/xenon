---
'@xenon-ui/solid': patch
---

`useShortcuts().list()` and a `createShortcut` handle's `active()` now start empty and false while hydrating, as on the server, then show the live shortcuts. Server-rendered help lists no longer log hydration key misses or lose rows, and attributes bound to `active()` no longer stay `false`.
