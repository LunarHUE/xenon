---
'@xenon-ui/solid': patch
---

A server-rendered toast with an element, fragment or component inside `Toast.Title` or `Toast.Description` no longer makes `hydrate()` throw and leave the page inert. Both parts now create their children once per toast instead of on every read.
