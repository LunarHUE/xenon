---
'@xenon-ui/dom': patch
---

Tooltip and HoverCard no longer open when a Dialog, Drawer or Menu moves focus to their trigger after a mouse click, either as initial focus or when focus returns on close. Focus still opens them when the last input was a key press, so Tab and keyboard-opened modals work as before. `createHoverIntent` makes that decision, and falls back to `:focus-visible` before it has seen any input.
