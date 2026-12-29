---
'@xenon-ui/dom': patch
'@xenon-ui/solid': patch
---

Escape now closes a visible Tooltip before it closes the Select or Combobox, or pops the Command page, beneath it. `@xenon-ui/dom/layer` exports `hasEscapablePassLayer` so custom widgets that handle Escape themselves can do the same.
