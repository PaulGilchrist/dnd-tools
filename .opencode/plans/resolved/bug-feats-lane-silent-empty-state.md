# Bug: 2024 Feats lane renders a silent empty list on genuine zero-match (EmptyFilterState not wired)

### Summary
The 2024 feats lane (`/rules/feats` under rule version 2024) has a persisted name/type/repeatable/minLevel/abilityScore filter, but unlike the four parity-fixed filter lanes it renders NO empty state on a genuine zero-match: the card list silently disappears with no message, no "Reset filters" button, and no console/network error. The user is left looking at a bare filter form over nothing.

### Steps to reproduce
1. Dev server; rule version 2024 (nav toggle or `localStorage.setItem('ruleVersion','2024')` + reload).
2. Open `http://localhost:5173/dnd-tools/rules/feats`.
3. Type `zzzq` into the Feats "Name" filter input (`#name`).
4. Observe the list area below the filter form.

### Expected behavior
Same UX as spells/monsters/magic-items/equipment since the empty-state-parity commit (`e915513`): a `StateMessage type="empty"` reading "No feats match your filters" + "Try broadening your search or resetting the filters." with a working "Reset filters" button (`EmptyFilterState`, `src/components/common/EmptyFilterState.jsx`).

### Actual behavior
- Cards: 0. `emptyState` regex over body text: false. Reset button: absent. No alert. No console errors.
- The `.main-content` tail ends at the filter form's last option ("Charisma") — nothing renders where the list would be.
- Reachable with ordinary values too: a persisted `featFilter2024` of `{name:"All",...}` (observed in a real localStorage snapshot from a prior session) also renders 0 cards silently — "All" is not a wildcard for the name filter, it substring-matches nothing.

### Likely location
Confident: `src/components/rules/Feats.jsx` (the 2024 filter path) never imports/renders `EmptyFilterState`. Grep confirms `EmptyFilterState` is wired only in `Spells.jsx`, `MonsterSearch.jsx`, `MagicItems.jsx`, `EquipmentItems.jsx`. The parity commit's scope was those four lanes; feats was missed. (The 5e feats path has no filter UI, so zero-match is unreachable there — the gap is 2024-only.)

### Suggested fix
Mirror the monsters/equipment rendering split: in `Feats.jsx`, after the loading branch, render `<EmptyFilterState subject="feats" onReset={resetToDefaults} />` when the filtered list is empty. The lane's filter state already persists via its filter-change effect (same pattern as monsters), so `setFilter(defaults)` alone should suffice for the reset — verify the mount-time save rewrites the key. Add the standard id-uniqueness/empty-state tests per the playbook's "Filter-empty-state lane pattern" recipe.

### Severity
Minor UX issue — silent failure instead of feedback, exactly the class `e888c5c`/`e915513` were filed for; no data integrity risk. Consistency gap with the established four-lane empty-state contract.

## Resolution

**FIXED** (2026-12-10).

### What was actually wrong

The "Likely location" was correct: `src/components/rules/Feats.jsx` never imported or rendered `EmptyFilterState`, so a genuine zero-match under 2024 rendered a silent empty list (repro confirmed live pre-fix on both paths — persisted `{name:"All"}` on load and typing `zzzq`: 0 cards, no `role=status`, `.main-content` ending at the filter form).

The "Suggested fix" was HALF wrong, and the live repro proved it: it claimed the lane "persists via its filter-change effect (same pattern as monsters), so `setFilter(defaults)` alone should suffice." It does not. The feats lane persists via the filter form's **explicit write-through handler** (the mount-time effect only seeds when NOTHING is saved — observed live: typing `zzzq` immediately rewrote `featFilter2024`). A `setFilter(defaults)`-only reset would have left the zero-match filter in localStorage and resurrected it on reload. The fix therefore mirrors **EquipmentItems** (the write-through sibling), not monsters: a named `filterChanged(newFilter)` (setFilter + setLocalStorageItem) reused by the form and by `resetFilters`, plus a module-level `DEFAULT_FEAT_FILTER` constant (mirroring `DEFAULT_EQUIPMENT_FILTER`) replacing the two inline default literals.

One extra guard the bug file didn't mention: the empty state is gated on `featsData` being loaded (`is2024 && featsData && filteredFeats.length === 0`). The feats lane ignores the hook's `error`/`retry` (no error state of its own — out of this bug's scope), so without the gate a failed fetch (data null) would have shown the misleading "No feats match your filters" — violating the EmptyFilterState contract ("loaded data with zero matches only"). 5e needs no sibling fix: `filterFeats` passes everything through under 5e and the filter UI is 2024-only, so zero-match is unreachable there (confirmed: the orphaned `2024/feats/Feats2024.jsx` is not routed — `App.jsx` redirects into the unified lane).

### Files changed

- `src/components/rules/Feats.jsx` — import `EmptyFilterState`; extract `DEFAULT_FEAT_FILTER`; extract `filterChanged` write-through (reused by `Feat2024Filter.onFilterChange`); add `resetFilters`; render `<EmptyFilterState subject="feats" onReset={resetFilters} />` inside the existing `.list` (spells/magic-items inline pattern) gated as above.
- `src/components/rules/Feats.emptyState.test.jsx` (new) — regression suite per the `<Lane>.emptyState.test.jsx` convention, mirroring `EquipmentItems.emptyState.test.jsx` (in-memory store via importOriginal-spread localStorage mock, real `RuleVersionProvider`, real `EmptyFilterState`). 6 tests lock: empty-state wording + Reset button on zero-match; Reset re-renders the list AND writes canonical defaults to `featFilter2024` (the write-through lock — a setFilter-only reset fails this); no empty state when the filter matches; failed fetch (data null) stays silent; loading renders no empty state; 5e renders no empty state.

### How it was verified

- **Live repro re-run (Playwright, `/dnd-tools/rules/feats`, ruleVersion 2024)**: persisted `name:"zzzq"` on load → "No feats match your filters" + "Try broadening your search or resetting the filters." + working Reset button (`role=status` ×1); clicking Reset → 71 cards back, empty state gone, `featFilter2024` rewritten to `{"name":"",...}` and surviving a full reload; original repro (type `zzzq` into `#name`) → empty state renders exactly as expected; a second reset cycle also clean.
- **Adjacent sanity**: 5e lane (42 cards, no `#name` filter form, no empty state) unaffected; restored the pre-probe localStorage snapshot exactly (8-key audit, only `featFilter2024` differed → restored); `git status --porcelain public/data/` clean.
- **Tests/lint**: `npx vitest run src/components/rules/Feats.emptyState.test.jsx` → 6/6 pass; `npx vitest run src/components/rules/` → 351/351 pass (existing `Feats.test.jsx` write-through assertions still green); `npm run lint` → zero errors, zero warnings.