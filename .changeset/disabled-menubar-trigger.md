---
'@xenon-ui/core': patch
---

Arrow keys, Home, and End now move focus from a disabled menubar trigger to an enabled trigger. Disabled triggers still stay out of the tab order and cannot open a menu. `composite` now starts arrow navigation from the item that receives the key instead of the active item, so this also applies to other widgets built on it.
