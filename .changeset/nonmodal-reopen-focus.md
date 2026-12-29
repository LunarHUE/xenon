---
'@xenon-ui/dom': patch
---

A nonmodal `Dialog` or `Drawer` moves focus back inside when it reopens during its exit transition. Before, focus stayed on the trigger, so anything typed was lost.
