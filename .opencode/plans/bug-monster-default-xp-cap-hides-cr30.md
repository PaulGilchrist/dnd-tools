# bug-monster-default-xp-cap-hides-cr30

### Summary
The monster-search default filter is internally inconsistent: `challengeRatingMax` defaults to 30 (in-scope) while `xpMax` defaults to 150,000 — which excludes exactly the six CR-30 monsters (all 155,000 XP). Filtering CR 30–30 therefore renders ZERO cards at ANY CR setting, the empty state offers no cause-explaining hint, and its "Reset filters" advice cannot resolve the case (Reset restores the same self-contradictory defaults).

### Steps to reproduce
1. Cold-load `http://localhost:5173/dnd-tools/monsters/search` in a fresh browser profile (default filter; no persisted `monsterFilter` key). The lane renders **630** cards, not the 636 in `public/data/monsters.json`.
2. In the Challenge Rating inputs, set minimum = 30 and maximum = 30 (numeric inputs, ids `challengeRatingMin` / `challengeRatingMax`).
3. Observe: 0 cards + the generic empty state "No monsters match your filters / Try broadening your search or resetting the filters." + a "Reset filters" button. No hint line (the only hint class is the inverted-range hint, `invertedRangeHint` in `MonsterSearch.jsx`).
4. Click "Reset filters" → defaults are restored (`xpMax` back to 150000) → CR 30 is no longer selected, so the user's intent is lost; re-entering CR 30/30 reproduces the zero-card state.
5. Control probe (proves the cause): type 155000 into the XP maximum input (`xpMax`) while CR 30/30 is set → exactly 6 cards appear: Archlich, Godzilla, Jormungandr, Tarrasque, Tiamat, Typhon (the complete CR-30 set per `monsters.json`).
6. Offline census confirms the excluded set: `node -e` over `public/data/monsters.json` — exactly 6 entries have `xp > 150000`, all CR 30 / 155,000 XP. The deep-link path also hits this: a cold `?index=tarrasque` under defaults renders the hidden-target notice (previously documented behavior).

### Expected behavior
Filtering monsters by challenge rating should surface the monsters at that rating. Either:
- the default `xpMax` should not exclude the CR-30 slice (the app's own deep-link Reveal path already treats 155,000 as the "guaranteed to uncover" cap — `MonsterSearch.jsx` `revealHiddenTarget` widens `xpMax` to `Math.max(default, target.xp)` and its comment explicitly acknowledges "six monsters carry 155,000 XP, above the default xpMax of 150,000"); or
- the empty state should carry a cause-explaining hint when the CR bounds are well-ranged but the XP cap excludes matches (parity with the inverted-range hint pattern); and/or the empty-state copy should not advise "resetting the filters" when Reset cannot resolve the case.

### Actual behavior
CR 30/30 → 0 cards, generic empty state, no hint, Reset does not resolve. The six CR-30 monsters (including Tarrasque and Tiamat — the two most iconic high-CR monsters in the game) are invisible by default and unreachable through the CR control at any setting unless the user independently discovers typing 155000 into the XP-maximum field. The default `challengeRatingMax: 30` asserts CR-30 is in scope while the default `xpMax: 150000` silently contradicts it for the same entities.

### Likely location
Confident (source-read):
- `src/hooks/useMonsterFilter.js` — `MONSTER_DEFAULT_FILTER.xpMax: 150000` (line 19) vs `challengeRatingMax: 30` (line 14). The 150000 value dates to the old `bf57914` commit ("Improving Monster Search") and predates/ignores the 155k-XP CR-30 entries; the Reveal path (`dd82d30`) later grew the 155000 widening as a targeted workaround.
- `src/components/monsters/MonsterSearch.jsx` — `resetFilters` (line 88, plain defaults) and `invertedRangeHint` (lines 27–37, the only hint class). `revealHiddenTarget` (lines 69–83) shows the intended "widen to cover" semantics.
- Data itself (`public/data/monsters.json`) is CORRECT — the six 155k-XP entries are valid; this is not an upstream data issue.

### Suggested fix
One-line alignment: raise `MONSTER_DEFAULT_FILTER.xpMax` to `155000` (the max XP present in the consolidated dataset — the same value the deep-link Reveal widening converges to), making the cold lane render all 636 monsters and the CR-30 slice reachable via its natural control. Check: (a) the hidden-deep-link notice logic (`useHiddenDeepLinkTarget`) — with the wider default, `?index=tarrasque` would no longer be hidden by defaults (notice simply won't fire; existing tests mock filters, verify they don't assert the 150000 default); (b) `MonsterSearch.hiddenDeepLink.test.jsx` expectations around `xpMax: 155000`; (c) any snapshot/count assertions expecting 630 cold cards. If the narrower default is a deliberate product choice instead, the fallback fix is a new hint class in `invertedRangeHint` (or a sibling) firing when CR bounds are well-ranged but `xpMax < max(dataset xp)` — plus softening the empty-state "resetting" advice.

### Severity
Broken feature (partial). The CR filter axis cannot surface the CR-30 slice at any CR setting — the app's own default CR-max (30) asserts that slice is in scope while the default XP cap silently excludes it; the empty state's guidance is unresolvable for the case. Not data integrity (data is correct) and more than cosmetic: two of the dataset's most-searched monsters (Tarrasque, Tiamat) are unreachable by their natural control. The fix is a one-line default alignment.