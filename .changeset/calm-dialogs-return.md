---
'@xenon-ui/solid': patch
---

Focus and blur handlers can write signals when a Dialog, AlertDialog, Drawer or Command.Dialog closes or unmounts. Solid 2.0.6 development builds threw `REACTIVE_WRITE_IN_OWNED_SCOPE` there and dropped the update, including uncommitted NumberField and TagsInput drafts.
