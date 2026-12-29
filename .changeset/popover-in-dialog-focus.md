---
'@xenon-ui/dom': patch
---

Closing a non-modal `Popover` inside a modal `Dialog` returns focus to the popover's trigger or `finalFocus`. It used to move focus to the first tab stop in the dialog.
