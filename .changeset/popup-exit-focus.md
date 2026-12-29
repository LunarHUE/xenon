---
'@xenon-ui/dom': patch
---

`Popover`, `Menu` and `ContextMenu` return focus to the trigger as soon as they close, not after their exit animation. Before, focus sat on the page body until the animation ended, so a quick Enter after Escape did nothing.
