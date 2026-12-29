---
'@xenon-ui/solid': patch
---

Escape returns focus to the trigger of a controlled `Menu` or `Menubar` menu even when the owner ignored an earlier close or menu switch. Focus previously fell to the page body or stayed on another `Menubar` trigger.
