---
'@xenon-ui/solid': patch
---

Keep keyboard navigation in DOM order when mounted items move or new items are inserted. This fixes command selection after hydration, Accordion navigation, menu opening focus and typeahead, and Menubar trigger order.

Moving mounted tabs or Listbox options now preserves the selected tab or highlighted option even when it was chosen by default. Explicit item arrays and virtual lists retain their data order.
