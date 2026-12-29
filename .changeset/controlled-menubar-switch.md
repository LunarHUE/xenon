---
'@xenon-ui/solid': patch
---

Switching between open `Menubar` menus calls `onValueChange` once with the new menu, without a `null` first. A controlled owner that rejects the new menu now keeps the current one open.
