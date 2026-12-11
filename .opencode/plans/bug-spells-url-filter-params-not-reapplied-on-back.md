# bug-spells-url-filter-params-not-reapplied-on-back

### Summary
On `/dnd-tools/spells`, URL filter params (`?name=`, `?levelMin=`, etc.) are consumed ONLY at mount: after a Reset-from-deep-link pushes a stripped history entry, pressing **Back** returns to the old param-carrying URL but the UI keeps the reset (default) filter — the address bar and the visible filter contradict each other until a manual reload re-applies the URL. The same lane's `?index=` param IS live-reactive (derived from `searchParams` every render), so filter-vs-index reactivity is inconsistent within one lane.

### Steps to reproduce
1. Fresh state (any rule version; 5e used here), open `http://localhost:5173/dnd-tools/spells?name=zzqxqq` — the zero-match EmptyFilterState renders ("No spells match your filters") and `#name` contains `zzqxqq`.
2. Click the Reset-filters button. The filter resets, the URL is stripped to `http://localhost:5173/dnd-tools/spells` (params-strip fix `4fdc6a7`), and 341 cards render. (`setSearchParams` pushes a NEW history entry — history.length grows by 1.)
3. Press the browser **Back** button. The address bar returns to `http://localhost:5173/dnd-tools/spells?name=zzqxqq`.
4. Observe the UI WITHOUT reloading: 341 cards render, `#name` is EMPTY, no empty state — the URL's filter is not applied.
5. Control: reload at that same Back-state URL → the filter IS applied (0 cards, empty state, `#name` = `zzqxqq`), proving the param is live and valid and the Back state is the divergent one.

### Expected behavior
Back/Forward navigation that changes filter params should either (a) re-apply the URL filter to the lane state (the URL is the lane's documented filter source of truth — "URL takes precedence over stored state on load"), or (b) at minimum not leave the address bar asserting a filter the UI visibly ignores. `?index=` already behaves reactively (Back to an `?index=`-changing entry expands/collapses the card live), so the lane's own precedent is (a).

### Actual behavior
After Back: `location.href` = `.../spells?name=zzqxqq` while the DOM shows the default filter (341 cards, empty `#name`, no empty state). The divergence persists until a manual reload, which snaps the UI to the URL (0 cards + empty state + input value). No console errors; no feedback surface explains the mismatch.

### Likely location
`src/components/spells/Spells.jsx` — the filter state is initialized once via `useState(() => loadSpellFilter(filterKey, searchParams))` (plus the version-key-swap branch at ~line 101); nothing re-derives `filter` from `searchParams` when the location's search string changes. Contrast `shownCard` (~line 118), which reads `searchParams.get('index')` on EVERY render and is therefore Back-reactive. Spells is the ONLY lane loading filters from URL params (sibling lanes are storage-only), so the blast radius is this lane alone. Confident on the mechanism; the fix shape needs a product decision (see below).

### Suggested fix
Two options; pick per product intent:
1. **Re-apply on param change** (mirrors `?index=` reactivity): an effect keyed on the filter-carrying search params that calls `setFilter(loadSpellFilter(filterKey, searchParams))` when `hasFilterParams(searchParams)` and the serialized params differ from the current filter — care needed to not fight the typed-filter path (only fire when the URL actually carries filter params, i.e. gate on `hasFilterParams`, and skip when the divergence was user-initiated Reset… which is exactly the Back case, so gating on `hasFilterParams` alone suffices).
2. **Don't push on Reset** (avoids creating the divergent entry at all): `setSearchParams(stripFilterParams(searchParams), { replace: true })` — Back then lands on the entry BEFORE the deep link instead of the pre-Reset one. Cheaper, but Back-into-a-deep-link-URL from elsewhere still diverges, so option 1 is the durable fix.
Investigation needed either way: confirm React Router 7.18.7 `setSearchParams` second-arg `replace` support (updater-function form already verified in the repo per the playbook), and check whether any lane test locks the current push-on-Reset behavior (`Spells.test.jsx` "Reset clears the URL filter params" block).

### Severity
Minor UX issue — state-consistency defect, self-healing on reload, no data-integrity risk (localStorage keys always hold the UI truth). But it is user-reachable through ordinary navigation (deep link → Reset → Back) and the address bar visibly lies about the active filter.

### Provenance note (not a `4fdc6a7` regression)
The divergence class predates the strip fix: pre-fix, Reset left the param in the address bar immediately (the original "reload reverts a reset" bug). `4fdc6a7` fixed the reload path and made Back a NEW reachable route into the pre-existing mount-only-load gap. Filed as its own minor bug, not against the fix.