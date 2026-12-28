---
'@xenon-ui/solid': patch
---

Server-rendered Tabs, Accordion and Collapsible parts with your own `id` now point `aria-controls` and `aria-labelledby` at that `id` before hydration. Tab panels and accordion regions keep their accessible names in the server HTML.
