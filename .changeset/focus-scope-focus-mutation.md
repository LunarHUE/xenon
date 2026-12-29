---
'@xenon-ui/dom': patch
---

Focus now stays on a control outside a popover or menu when pressing it changes the DOM as it takes focus. Before, focus could jump back inside, such as from a tapped menu item to the submenu it just closed.
