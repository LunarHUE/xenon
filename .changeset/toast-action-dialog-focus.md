---
'@xenon-ui/solid': patch
---

Closing a `Dialog` opened from a toast action inside `Toast.Portal` returns focus to that action, or to the `finalFocus` you set. Before, focus dropped to the page body.
