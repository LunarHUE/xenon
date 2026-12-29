---
'@xenon-ui/dom': patch
'@xenon-ui/solid': patch
---

Global shortcuts fire again as soon as a modal dialog or popover closes, instead of waiting for its exit animation to finish. Pressing `Command.Dialog`'s `openShortcut` during the exit reopens the palette.
