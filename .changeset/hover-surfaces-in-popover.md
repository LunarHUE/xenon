---
'@xenon-ui/solid': patch
---

`Popover.Trigger` and `Popover.Close` now control the surrounding `Popover` when they sit inside a `Tooltip` or `HoverCard`, including with `as` in either order. Before, they acted on the tooltip or card, so the popover never opened or closed.
