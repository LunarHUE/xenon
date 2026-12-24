---
'@xenon-ui/solid': patch
---

Adding a toast in the same update that unmounts an open Dialog or AlertDialog no longer throws `InvalidStateError`. `Toast.Viewport` called `showPopover()` while the closing modal had it detached from the document, which stopped later updates. The toast now shows once `Toast.Portal` moves back to the page.
