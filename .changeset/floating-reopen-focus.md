---
'@xenon-ui/dom': patch
'@xenon-ui/solid': patch
---

A nonmodal `Popover`, or a `Combobox` with its input in the popup, moves focus back inside when it reopens during its exit transition. Before, focus stayed on the trigger, so anything typed was lost.
