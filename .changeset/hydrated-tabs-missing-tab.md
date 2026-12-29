---
'@xenon-ui/solid': patch
---

Server-rendered Tabs whose selected value has no tab now show the first enabled tab and its panel, as a client render does. Hydration no longer leaves a second panel visible or a second tab selected, including when a tab streams in late.
