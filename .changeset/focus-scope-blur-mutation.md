---
'@xenon-ui/dom': patch
---

Focus now reaches the next control when an `onBlur` handler changes the DOM inside a dialog, drawer, popover or navigation menu. Showing a validation message on blur no longer sends focus back to the field the user just left.
