---
'@xenon-ui/solid': patch
---

Server-rendered Dialog, AlertDialog and Drawer triggers now set `aria-controls` to the `id` you pass to `Content`. Before, it pointed at a generated ID that wasn't on the page until hydration.
