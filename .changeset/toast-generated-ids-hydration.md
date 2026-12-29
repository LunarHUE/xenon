---
'@xenon-ui/solid': patch
---

A server-rendered toast added without an `id` now has the same generated ID in the HTML and in `record.id` after hydration. `aria-labelledby` and `aria-describedby` no longer point at missing elements when you build part IDs from `record.id`.
