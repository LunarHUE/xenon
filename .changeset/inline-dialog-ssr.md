---
'@xenon-ui/solid': patch
---

An open Dialog, AlertDialog or Drawer rendered inline with `Viewport` and `Content` no longer logs `[SERVER_WRITE]` during server rendering. The `id` and ARIA attributes you set on `Content` now reach the native dialog in the server HTML. Before, the server left them out.
