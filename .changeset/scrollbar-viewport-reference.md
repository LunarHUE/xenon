---
'@xenon-ui/solid': patch
---

Point `ScrollArea.Scrollbar`'s `aria-controls` at a Viewport with a custom `id` when the Scrollbar comes first in server HTML, and after hydration when the Viewport suspends inside `<Loading>` during streaming SSR.
