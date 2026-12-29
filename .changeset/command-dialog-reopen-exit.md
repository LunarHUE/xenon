---
'@xenon-ui/solid': patch
---

`Command.Dialog` starts with a fresh query and page stack, and focuses `Command.Input`, when it reopens during its exit transition. Before, it kept the previous search text and pages.
