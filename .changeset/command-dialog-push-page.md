---
'@xenon-ui/solid': patch
---

`Command.Dialog` stays open when an `onSelect` handler opens a page, through `pushPage` or controlled `pages`. Before, it closed unless the handler also called `event.preventDefault()`.
