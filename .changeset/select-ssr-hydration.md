---
'@xenon-ui/solid': patch
---

Fix server-rendered `Select` triggers that did nothing after hydration. A server-rendered `Select` with `defaultOpen` no longer throws and stops the rest of the page from updating.
