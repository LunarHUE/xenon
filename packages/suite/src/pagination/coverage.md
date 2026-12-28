# Pagination coverage

`pagination.alpha.1` passes in jsdom, Chromium and WebKit. It covers landmark
naming, current-page changes, boundary disabling, ordinary tab-stop attributes,
decorative ellipses and the suite's axe rules. `alpha.2` and `alpha.3` pass in
Chromium and WebKit with native Tab, Enter and Space input, button form behavior,
and enabled/disabled anchor semantics.

Core tests cover the bounded range, invalid numeric inputs, current/repeated
selection and cancellation. Solid tests cover controlled/uncontrolled state,
count clamping, reactive For ranges, author cancellation and stable hosts. The
SSR fixture verifies render-function ranges and links with href/current state.
`e2e/pagination.spec.ts` checks that element and callback children are
constructed once on the server and once during hydration, from string and
streamed markup, and that the hydrated buttons keep focus and select with Enter.

No roving focus, routing library, item-count/page-size conversion, locale labels,
or constant-width range is shipped. Windows cap at 100 to bound allocations.
Custom forwarding components and assistive-technology speech are not covered by
these tests. Modified-link activation retains native browser behavior;
the native tests here exercise Enter and Space, not opening a separate tab.
