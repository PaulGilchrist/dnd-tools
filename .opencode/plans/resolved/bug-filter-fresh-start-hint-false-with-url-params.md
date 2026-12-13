# bug: FilterFreshStartNotice claims "filters start fresh" while a URL filter param actually carries over

### Summary
When the spells lane is loaded from a URL carrying filter params (e.g. a copied share link `?name=gale`) and the user then toggles the rule version, the new transient hint renders "Spell filters start fresh for 2024 — your 5e filters are saved and return when you switch back." — but the incoming lane does NOT start fresh: `loadSpellFilter`'s URL branch wins, the URL filter is applied to the form/roster, AND the save effect seeds it under the incoming version's key (`spellFilter2024` = `{name:"gale",...}`). The hint's core claim is false in this state.

### Steps to reproduce
1. Fresh partition (isolated tab), default 5e. Go to `http://localhost:5173/dnd-tools/spells?name=gale` (URL-param filter loads and persists under `spellFilter`; 0 cards + empty state is fine — the param is what matters).
2. Remove the incoming-version key to simulate a first 2024 visit: `localStorage.removeItem('spellFilter2024')` (devtools or evaluate).
3. Click the nav "2024" version button (URL stays `/dnd-tools/spells?name=gale` — the nav toggle does not clear search params).
4. Observe the notice and the form.

### Expected behavior
The hint should only render when filters actually start fresh (its own gating criteria: incoming key absent AND the mount seeds defaults). With a URL filter param present, the incoming filter is NOT fresh — either suppress the hint (the URL branch already carries the user's filter across, nothing "vanished") or word it to match reality.

### Actual behavior
Observed live (2026-12-13, dev server, run 66):
- Notice rendered: "Spell filters start fresh for 2024 — your 5e filters are saved and return when you switch back." (role=status, `.filter-fresh-start-notice`)
- Simultaneously: `#name` input = `gale` (URL filter applied, NOT fresh defaults), 0 cards (2024 roster filtered by gale), and `localStorage spellFilter2024` = `{"castingTime":"All","class":"All","levelMin":0,"levelMax":9,"name":"gale","status":"All","bookmarked":"All"}` — the incoming key seeded with the URL filter, not defaults.
- Control: with NO URL param, the same toggle sequence renders the hint with the claim TRUE (fire filter retained under `spellFilter`, `spellFilter2024` seeded with defaults, form cleared) — so the mismatch is specific to the URL-param path.
- Reload mid-hint correctly never re-shows it (in-memory signal), so the false claim is confined to the first 5s window after the flip.

### Likely location
Confident: `src/components/spells/filterFreshStartHint.js` — `versionSwitchFilterDrop(versionSwitch, ruleVersion)` checks only storage-key presence (`getLocalStorageItem(activeKey)`) and never consults the URL. The caller (`src/components/spells/Spells.jsx:96`) has `searchParams` in scope but passes nothing about it; the mount's filter comes from `loadSpellFilter(filterKey, searchParams)` whose URL branch wins over storage. Reachable through normal use: any share-row/copy-link URL (which always carries filter params) opened and then version-toggled.

### Suggested fix
Pass the URL state into the decision and return null when the incoming mount will load a URL-filtered (non-fresh) filter — e.g. `versionSwitchFilterDrop(versionSwitch, ruleVersion, hasFilterParams(searchParams))` with an early `return null` when true; or compare the loaded filter (`loadSpellFilter(filterKey, searchParams)` is already computed one line below) against `isDefaultSpellFilter` and suppress the hint when it isn't default. The unit tests in `src/components/spells/filterFreshStartHint.test.js` / `Spells.test.jsx` would gain a URL-param case.

### Severity
Minor UX issue — a transient (≤5s), self-dismissing informational notice making an inaccurate claim in a reachable-but-uncommon state (share-link URL × version toggle). No data integrity risk: storage separation and filter retention are correct; only the wording is wrong.

## Resolution

**FIXED 2026-12-13.** The "Likely location" diagnosis was correct: `versionSwitchFilterDrop` consulted only storage-key presence and never the URL, so a URL filter param carrying across the flip made the "start fresh" claim false. The fix adopts the second suggested option — compare the **mounted filter** against `isDefaultSpellFilter` — which is stricter and more robust than a bare `hasFilterParams` gate: it locks the hint's truth to the filter the lane ACTUALLY renders (given criterion 2, a non-default mounted filter can only come from `loadSpellFilter`'s URL branch — exactly the carry-over this bug is about), instead of to the presence of a param; a URL whose params happen to serialize to defaults would still legitimately earn the hint.

**Files changed:**
- `src/components/spells/filterFreshStartHint.js` — `versionSwitchFilterDrop` gains a third param `mountedFilter` and a new leg 3: `if (!isDefaultSpellFilter(mountedFilter)) return null;`. The JSDoc criteria list renumbers to four legs and documents the URL carry-over as the reason.
- `src/components/spells/Spells.jsx` — the mount-time `versionSwitchFilterDrop` call is moved BELOW the `filter` useState (so the just-loaded `filter` is in scope) and passes it as the third arg. The decision is still made ONCE at lane MOUNT via the `useState` initializer — the cold-flip timing contract (key seeded by the save effect before the notice mounts) is preserved.
- `src/components/spells/filterFreshStartHint.test.js` — the existing calls updated to pass a mount filter; a new case locks the NON-DEFAULT-mounted rejection (the URL carry-over shape).
- `src/components/spells/Spells.test.jsx` — a new lane-wiring case renders `?name=gale` under a `{from:'5e',to:'2024'}` switch and asserts the hint is ABSENT while the carried `gale` filter persists under `spellFilter2024`.

**Verification:**
- Vitest: `filterFreshStartHint.test.js` 9/9, `Spells.test.jsx` 47/47, whole `src/components/spells/` folder 75/75 pass. `npm run lint` clean (0 errors, 0 warnings). The two new tests were negative-verified: with the new leg removed, exactly those two fail (2 failed | 54 passed) — proving they lock the fixed behavior and not incidental state.
- Live re-verification (Playwright, isolated partition, `?name=gale`): after the 2024 nav toggle the notice is now **ABSENT** (was rendered pre-fix), while `#name` still shows `gale` and `spellFilter2024` still seeds the carried filter — the false claim is gone, the (correct) carry-over behavior is unchanged.
- Control case (NO URL param) re-verified: the same 5e→2024 toggle STILL renders the hint (role=status, `.filter-fresh-start-notice`, wording intact) with the form seeded to defaults — the hint's original true-claim path is unaffected.
- `git status --porcelain public/data/` empty; no data files touched (this was purely a client-side decision-logic bug, not UPSTREAM).