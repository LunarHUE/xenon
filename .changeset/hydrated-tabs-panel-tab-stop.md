---
'@xenon-ui/solid': patch
---

A server-rendered `Tabs.Panel` with focusable content no longer keeps `tabindex="0"` after hydration, so Tab moves from the selected tab straight to that content.
