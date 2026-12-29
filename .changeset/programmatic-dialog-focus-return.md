---
'@xenon-ui/dom': patch
'@xenon-ui/solid': patch
---

Closing a `Dialog`, `AlertDialog` or `Drawer` that you opened from your own button returns focus to that button, even when the root also renders a Trigger. `createDialogController` accepts `fallbackFocus`, a target to focus when neither `finalFocus` nor the opener can take focus.
