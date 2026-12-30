---
'@xenon-ui/dom': patch
---

Closing a `Popover` returns focus to its trigger after `onOpenChange` refused an earlier close caused by focus moving outside. Focus used to drop to the page body when the user came back and pressed `Popover.Close`.
