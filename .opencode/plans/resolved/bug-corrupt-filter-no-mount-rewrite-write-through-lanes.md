# bug: Corrupted filter values never converge in storage on the write-through lanes (equipment, 2024 feats)

### Summary
`sanitizeFilter` repairs wrong-typed persisted filter values in memory (lane renders, console.warn fires), but the two write-through-persistence lanes — equipment (`equipmentItemsFilter`) and 2024 feats (`featFilter2024`) — never rewrite the REPAIRED filter back to localStorage on mount. The corrupt value persists indefinitely, re-warning on every load, while the effect-persist lanes (spells/monsters/magic-items) converge on mount. This breaks the repair contract established by the corrupt-filter-type fix ("the mount-time save rewrites the cleaned filter").

### Steps to reproduce
1. With rule version 2024, on `http://localhost:5173/dnd-tools/`, run in devtools:
   `localStorage.setItem('equipmentItemsFilter', JSON.stringify({ category: null, bookmarked: 'All', name: 123, property: 'All', range: ['x','y'] }))`
2. Hard-reload `http://localhost:5173/dnd-tools/equipment-items`.
3. Observe: lane renders 289 cards (in-memory repair worked), console warns `sanitizeFilter: ignoring wrong-typed saved value(s) [name, range] — using defaults.`, then read the key back:
   `localStorage.getItem('equipmentItemsFilter')` → STILL the corrupt string `{"category":null,"bookmarked":"All","name":123,"property":"All","range":["x","y"]}`.
4. Control (same session): change any filter select (e.g. Category) → the key is rewritten clean (`{"category":"Adventuring Gear",...,"name":"","range":"All"}`) — convergence only happens via user interaction.
5. Same probe on feats: `localStorage.setItem('featFilter2024', JSON.stringify({ name: 123, type: 'All', repeatable: 'All', minLevel: 'x', abilityScore: 'All' }))`, reload `http://localhost:5173/dnd-tools/rules/feats` → 71 cards render, warn fires, key stays corrupt.
6. Contrast (effect-persist lanes): `localStorage.setItem('monsterFilter', JSON.stringify({ name: 123, ... }))` + reload `/monsters/search` → key IS rewritten to clean defaults on mount; identical for `magicItemsFilter` and `spellFilter2024`.

### Expected behavior
Per the sanitizeFilter repair contract (resolved `bug-corrupt-filter-field-types-crash-lanes`, and the map's "Persistence / corrupted storage — deep" row): wrong-typed values are repaired to defaults with a console.warn AND the mount-time save rewrites the cleaned filter, so storage converges with the UI after one load. All six filter-persisting lanes should behave the same way.

### Actual behavior
- Equipment + 2024 feats: repair happens in memory only; the corrupt JSON stays in localStorage across reloads (verified twice each), re-warned on every load. Storage and UI disagree until the user touches the filter form.
- Spells/monsters/magic-items: converge on mount (key rewritten clean). Verified in the same session.

### Likely location
Confident (source-read):
- `src/components/equipment-items/EquipmentItems.jsx` lines 127–134: the mount effect writes only `if (!savedFilter || savedFilter.bookmarked !== filter.bookmarked)` — a sanitizeFilter repair (name/range/etc.) changes neither condition, so no rewrite.
- `src/components/rules/Feats.jsx` lines 48–56: seed effect is guarded `if (!savedFilter)` only ("only writes when nothing is saved yet" per its own comment) — repairs never trigger a write.
- The effect-persist lanes (MagicItems.jsx filter-change effect, Spells/monster equivalents) write unconditionally on filter changes including mount, which is why they converge.

### Suggested fix
Extend the mount-time write condition on both write-through lanes to cover sanitize repairs. Cheapest correct approach: compare the saved value against the sanitized+normalized in-memory filter and write when they differ, e.g. in EquipmentItems.jsx replace the `!savedFilter || savedFilter.bookmarked !== filter.bookmarked` condition with a shallow-inequality check (`Object.keys(filter).some(k => filter[k] !== savedFilter[k])` — covers null-fill, type-repair, AND legacy-bookmarked normalization in one contract); same shape in Feats.jsx (drop the `!savedFilter`-only guard for "saved exists but differs"). Beware: the write runs inside the data-loaded effect — keep it idempotent (writing the same value again is harmless but re-triggers the effect's deps; compare-before-write avoids a write loop). Alternatively have `sanitizeFilter` report repaired keys and gate the write on that. Note Feats' effect is 2024-only by design — leave that scoping alone.

### Severity
Minor UX issue / mild data-integrity risk — no crash and no functional breakage (in-memory repair keeps the lane correct), but storage permanently misreports the user's filter state, console.warn noise repeats every load, and the documented repair contract ("mount-time save rewrites the cleaned filter") is false for two of the six persisting lanes.

## Resolution

**Outcome: FIXED (2026-12-10).** The "Likely location" diagnosis was confirmed verbatim: `EquipmentItems.jsx`'s mount effect wrote only when `!savedFilter || savedFilter.bookmarked !== filter.bookmarked` (a sanitizeFilter repair changes neither), and `Feats.jsx`'s seed effect was guarded `if (!savedFilter)` only — while the effect-persist lanes (Spells `useEffect(() => setLocalStorageItem(filterKey, filter), [filterKey, filter])`, `useMonsterFilter`, MagicItems' `saveFilterToStorage` effect) write unconditionally and converge. Not a data issue: the corrupt values are hand-seeded localStorage writes; `public/data/` untouched (`git status --porcelain public/data/` clean).

**Pre-fix repro re-confirmed live** (Playwright, persistent profile, `ruleVersion='2024'`): equipment — seeded `{"category":null,"bookmarked":"All","name":123,"property":"All","range":["x","y"]}` + hard reload `/equipment-items` → 289 cards, warn `sanitizeFilter: ignoring wrong-typed saved value(s) [name, range] — using defaults.`, key STILL corrupt after mount; control: Category select → key rewritten clean (115 cards). Feats — seeded `{"name":123,"type":"All","repeatable":"All","minLevel":"x","abilityScore":"All"}` into `featFilter2024` + reload `/rules/feats` → 71 cards, warn fired, key STILL corrupt. Contrast: corrupt `monsterFilter` + reload `/monsters/search` → 630 cards, key rewritten clean on mount.

**Fix**: new shared predicate `savedFilterNeedsRewrite(savedFilter, filter)` in `src/utils/localStorage.js`, placed beside `sanitizeFilter` (the repair half of the same contract; the repo's pattern for small shared filter-storage predicates). It returns true when nothing is saved or the saved object differs shallowly from the cleaned in-memory filter — key-count clause catches dropped stale keys, value scan catches type/null repairs, missing keys, and the legacy bookmarked normalization; non-object saved values (`5`, `"abc"`, `[]`) mismatch keys → true. Both write-through lanes now gate their mount write on it:
- `EquipmentItems.jsx`: replaced the `!savedFilter || savedFilter.bookmarked !== filter.bookmarked` condition.
- `Feats.jsx`: replaced the `!savedFilter`-only guard (2024-only scoping left alone, per the bug file).

**Evaluation of the suggested fix**: the shallow-inequality suggestion was adopted with ONE extension — a key-count clause. A value-only scan leaves a saved `{...defaults, staleKey}` persisted forever (all default values match), which would NOT match the effect-persist lanes' convergence (their unconditional mount write drops stale keys). Compare-before-write keeps the rewrite idempotent: a clean saved value is never touched, and a user filter change still writes through exactly once (the re-run effect sees saved === filter — no write loop).

**Shared-helper choice**: the bug itself is contract drift between lanes, so the comparison lives in ONE testable unit both lanes import (they already import `sanitizeFilter` from this module). Mock-safety verified: every test file rendering these two lanes uses `importOriginal` + selective overrides; the five full-replacement `vi.mock`s (NavTop, Races, three hook tests) render trees that never import the new export.

**Dual-ruleset**: one fix covers both — equipment is a single shared dataset/component; feats is one component with a version-keyed effect. Races checked and OUT of scope: it seeds the constant `{category:'All'}` only when nothing is saved and never reads the key back through `sanitizeFilter`/predicates — no repair path to converge.

**Regression tests** (negative-verified — with both guards reverted to pre-fix, exactly the two bug-lock tests per lane fail; the idempotency locks pass):
- `src/utils/localStorage.test.js` — new `describe('savedFilterNeedsRewrite')` (6 tests): null seed; the bug's exact wrong-typed shape (asserted against real `sanitizeFilter` output); null-fill/missing keys; stale keys; non-object saved values; false for clean values incl. key-order independence and a legitimate non-default filter.
- `src/components/equipment-items/EquipmentItems.filterConvergence.test.jsx` (new; mirrors `EquipmentItems.emptyState.test.jsx`'s store-backed mock preamble + the main test file's change-button form mock): corrupt seed → lane renders AND store converges to defaults; stale keys dropped; clean saved → zero writes; user change → exactly one write-through.
- `src/components/rules/Feats.filterConvergence.test.jsx` (new; mirrors `Feats.emptyState.test.jsx` + `Feats.test.jsx` preambles): the same four locks for `featFilter2024`.
- Stale-comment maintenance: `Feats.emptyState.test.jsx` carried two comments claiming the seed effect "only writes when nothing is saved" / "setFilter alone would NOT suffice" — false after the fix; reworded (no assertion changes).

**Verification**:
- Tests: the 3 touched/new unit+lane files 42/42; touched folders (`equipment-items/`, `rules/`, `utils/`) 914/914; FULL suite 166 files / 2254 tests passed; `npm run lint` zero errors/warnings (one transient `no-unused-vars` on a new test's destructuring, fixed with `_levelMax`).
- Live re-verification (same corrupt values, fresh loads): equipment → 289 cards, key rewritten `{"category":"All","bookmarked":"All","name":"","property":"All","range":"All"}` on mount; SECOND reload → ZERO console warnings, key stays clean (the "re-warns every load" symptom is gone; the repair warn fires only while a corrupt key exists, by design). Feats → 71 cards, `featFilter2024` rewritten `{"name":"","type":"All","repeatable":"All","minLevel":0,"abilityScore":"All"}`.
- Adjacent sanity (live): legitimate non-default filter `name:'long'` PRESERVED across reload (3 cards, key untouched — no over-repair); legacy `bookmarked:'Bookmarked'` normalized to `'true'` and rewritten on mount (the old guard's original purpose preserved under the new comparison); user Category change wrote through (`category:'Armor'`, bookmarked `'true'` retained).
- localStorage hygiene: 8-key snapshot captured into `sessionStorage.__qaSnapshot` (survives reloads; separate store from the app's localStorage — new playbook pitfall), restored programmatically in one bounded call: `equipmentItemsFilter` + `featFilter2024` restored to their exact snapshot strings, probe-created `monsterFilter` removed, temp key deleted, final listing diffed clean (8 keys, zero mismatches/extras).

**Files changed**: `src/utils/localStorage.js` (new `savedFilterNeedsRewrite` export), `src/components/equipment-items/EquipmentItems.jsx` (mount-write guard), `src/components/rules/Feats.jsx` (seed-effect guard + stale comment), `src/utils/localStorage.test.js` (unit describe), `src/components/equipment-items/EquipmentItems.filterConvergence.test.jsx` (new), `src/components/rules/Feats.filterConvergence.test.jsx` (new), `src/components/rules/Feats.emptyState.test.jsx` (stale comments), `docs/test-setup-playbook.md` (lane-split pitfall amended to lane-uniform + sessionStorage snapshot-carry recipe). The exploration map's run-7 claims about the lane-split are stale-by-design and left for the next e2e run to re-derive.