---
'@xenon-ui/core': patch
'@xenon-ui/solid': patch
---

Combobox and Select now index options once per snapshot, avoiding repeated scans when opening a large list or moving the highlight. Command caches group positions when ranking search results. Menu, Listbox and Select share the same typeahead matching and 700 ms buffer timeout.
