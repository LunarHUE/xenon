---
'@xenon-ui/solid': patch
---

Server-rendered RadioGroup items are now keyboard reachable before hydration, with Tab landing on the checked radio or the first enabled one. Disabled items render `disabled` or `aria-disabled` in the server HTML, so they can't be selected before hydration.
