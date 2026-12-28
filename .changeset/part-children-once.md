---
'@xenon-ui/solid': patch
---

Calendar and RangeCalendar parts, `Editable.Preview` and `Toast.Action` now create their JSX children once instead of two or three times. Server-rendered custom calendar grids, previews and toast actions hydrate without hydration key misses.
