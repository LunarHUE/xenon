---
'@xenon-ui/solid': patch
---

A portaled `Select`, `Combobox`, `Menu` or non-modal `Popover` inside `<Popover modal>` now mounts within the modal popover's content. Before, it mounted on the page behind and was inert, so it ignored clicks and was hidden from assistive technology.
