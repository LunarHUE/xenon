---
'@xenon-ui/solid': patch
---

Render `<Loading>` passed directly as children to Combobox.Content, Combobox.Viewport and the Popover, HoverCard, Tooltip, Dialog, AlertDialog, Drawer, Menu, ContextMenu, Calendar, RangeCalendar, Pagination and TagsInput roots, instead of refetching in a loop. A children callback on these parts must declare its parameter, since a function whose `length` is 0 is now rendered as content.
