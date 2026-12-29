---
'@xenon-ui/solid': patch
---

Fix parts that resolve inside a streamed `<Loading>` boundary keeping internal `xenon-field-*` and `xenon-resizable-*` values in their attributes after hydration. Late Resizable panels and handles work again, and late labels, triggers and popup content keep correct ARIA references.
