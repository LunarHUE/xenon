---
'@xenon-ui/dom': patch
---

Closing a Dialog opened from a Popover action or `Menu.Item` returns focus to the Popover or Menu trigger when the popup has closed. Focus used to drop to `document.body`.
