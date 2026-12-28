---
'@xenon-ui/solid': patch
---

`Combobox.Content` and `Combobox.Viewport` now create their children once instead of three times. An open Combobox with explicit items hydrates from server HTML without hydration key misses.
