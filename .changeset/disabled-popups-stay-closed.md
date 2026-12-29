---
'@xenon-ui/solid': patch
---

Disabling an open `Select`, `Combobox` or `Tooltip`, or making an open `Select` or `Combobox` readonly, now calls `onOpenChange(false)` once. The popup no longer reopens by itself when the control is enabled again.
