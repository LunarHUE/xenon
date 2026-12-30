---
'@xenon-ui/solid': patch
---

When several triggers share a `Popover`, `Dialog`, `AlertDialog` or `Drawer`, only the trigger that opened it now gets `data-state="open"`. The others stay `data-state="closed"`, so `[data-state=open]` styles no longer highlight every trigger.
