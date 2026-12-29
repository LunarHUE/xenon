---
'@xenon-ui/solid': patch
---

Server-rendered shortcut hints now switch to Apple keys after hydrating on a Mac or iOS device. `aria-keyshortcuts` on `Command.Item` and the `createShortcut` handle's `keys`, `label` and `ariaKeyshortcuts` match the key that fires, instead of staying on `Control`.
