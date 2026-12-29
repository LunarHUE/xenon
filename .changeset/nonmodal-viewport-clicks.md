---
'@xenon-ui/solid': patch
---

A press outside a non-modal `Dialog` or `Drawer` that uses `Viewport` now reaches the page control under it as well as dismissing the overlay. Before, the full-window Viewport swallowed the press, and page controls could not be clicked before JavaScript loaded.
