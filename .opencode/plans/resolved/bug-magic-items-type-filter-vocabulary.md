# bug-magic-items-type-filter-vocabulary

### Summary
The magic-items Type filter's hardcoded option list does not match the dataset: `Potion` (28 items) and `Shield` (5 items) have no option — those 33 items are unreachable through the Type axis — while the offered `Artifact` option matches zero items (no item in `magic-items.json` has `type: "Artifact"`; artifact is a *rarity* value, and the Rarity dropdown already covers it).

### Steps to reproduce
1. Navigate to `http://localhost:5173/dnd-tools/magic-items` (either rule version — magic items are a single shared dataset and both versions render the same `MagicItems2024FilterForm`).
2. Open the Type dropdown: options are All, Wondrous Item, Rod, Staff, Wand, Weapon, Armor, Scroll, Ring, Amulet, Artifact. There is no Potion and no Shield option.
3. Select Type = Artifact → the list renders **0 cards** (verified live: `artifactCount: 0`), with no explanation that the option is dead.
4. Control: Type = Ring → 23 cards (matches `magic-items.json` Ring count exactly); Rarity = common → 54 cards (matches data). Total at defaults: 415 cards.
5. Data ground truth (`public/data/magic-items.json`, 415 items): type distribution is Wondrous Item 235, Weapon 53, Potion **28**, Ring 23, Armor 21, Staff 18, Wand 16, Rod 8, Amulet 5, Shield **5**, Scroll 3 — and **no `Artifact` type at all** (artifact appears only as a rarity: 13 items).

### Expected behavior
The Type filter's option set should cover every `type` value present in the dataset (or be derived from it), so every item is reachable through the filter; options that match nothing should not be offered.

### Actual behavior
- 33 of 415 items (all Potions and all Shields) can never be selected via Type — they only appear under `All` or via name search.
- Type = Artifact always returns an empty list with zero feedback.

### Likely location
Confident: `src/components/2024/magic-items/MagicItems2024FilterForm.jsx` lines 86–97 — the Type `<select>` options are hardcoded and were evidently written from memory: `Potion` and `Shield` were omitted, and `Artifact` (a rarity, already present in the Rarity dropdown at line 75) was added by confusion. The filtering predicate in `src/components/magic-items/MagicItems.jsx` (exact, case-insensitive string equality) is fine. Not an upstream data fix — the data is coherent; the dropdown is what diverges from it. (Related but separate data observation: 14 items carry non-standard `rarity` values — `varies` ×12, `uncommon (+1), rare (+2), or very rare (+3)` ×1, `rare (+1), very rare (+2), or legendary (+3)` ×1 — which match no Rarity option by design of exact matching; that ambiguity belongs upstream in dnd-campaign-suite if anyone wants those items rarity-filterable.)

### Suggested fix
Derive the Type options from the data at render time (unique sorted `type` values from the magic-items list) so the vocabulary can never drift from `magic-items.json` again — the same treatment the name-filter `pattern` got in `cc52c91` (data-derived). If a static list is preferred, add `<option>Potion</option>` and `<option>Shield</option>` and remove `<option>Artifact</option>`. A regression test should assert dropdown option values === unique data types (the existing `MagicItems2024FilterForm.test.jsx` is the natural home).

### Severity
Broken feature. The Type filter is a primary filtering axis and silently cannot express 2 of the 11 types in the dataset, while offering one dead end — a user filtering for Potions gets "No items" semantics with no affordance to recover except clearing the filter.

## Resolution

**FIXED — 2026-12-10.**

### Root cause (confirmed — the "Likely location" was accurate)
The hardcoded Type `<select>` in `src/components/2024/magic-items/MagicItems2024FilterForm.jsx` (old lines 86–97) had drifted from `public/data/magic-items.json`: `Potion` (28 items) and `Shield` (5 items) had no option, and `Artifact` was offered even though no item carries `type: "Artifact"` — artifact is a *rarity* (13 items) already covered by the Rarity dropdown's `value="artifact"` (the predicate's case-insensitive compare matches it). The data is coherent — no upstream change needed. The filtering predicate in `MagicItems.jsx` was fine, as suspected.

### Approach
Corrected the static list (kept static per codebase convention — every sibling dropdown is a static list, and the form is purely presentational; runtime data-derivation would require inventing a new prop/data flow). Drift protection comes from the test, not the architecture: the regression test reads the real JSON (the `readFileSync` + `DATA_ROOT` pattern established in `MagicItemCard.smoke.test.jsx`) and asserts the dropdown's option values === the unique `type` values in the data, in both directions.

### Files changed
- `src/components/2024/magic-items/MagicItems2024FilterForm.jsx` — Type options now All, Wondrous Item, Rod, Staff, Wand, Weapon, Armor, **Shield**, **Potion**, Scroll, Ring, Amulet (Artifact removed), with a data-provenance comment.
- `src/components/2024/magic-items/MagicItems2024FilterForm.test.jsx` — new regression test `type select options match the unique type values in magic-items.json` (data-derived two-way equality + explicit Potion/Shield present, Artifact absent) plus the `DATA_ROOT`/`readItems` helpers.

Dual-ruleset: no second form exists — magic items are a single shared dataset and `MagicItems.jsx` renders this one form under both 5e and 2024; verified live under both versions.

### Verification
- **Pre-fix live repro** (Playwright, `http://localhost:5173/dnd-tools/magic-items`): Type options were All, Wondrous Item, Rod, Staff, Wand, Weapon, Armor, Scroll, Ring, Amulet, Artifact — no Potion/Shield; Type=Artifact → **0 cards**; Ring → 23; `selectOption('Potion')`/`('Shield')` timed out waiting for options that don't exist; All → 415.
- **Post-fix live re-verification** (fresh reload): options = All, Wondrous Item, Rod, Staff, Wand, Weapon, Armor, Shield, Potion, Scroll, Ring, Amulet; Type=Potion → **28 cards**, Type=Shield → **5**, Ring → 23 (control), Rarity=artifact → 13 (artifact still reachable via the Rarity dropdown, as intended), All → 415. Under **5e** (nav toggle): identical vocabulary, Potion → 28, 415 at defaults. Zero console errors. localStorage restored to the exact pre-probe snapshot (6 keys, 0 mismatches, none created); `git status --porcelain public/data/` empty.
- **Tests**: `npx vitest run src/components/2024/magic-items/MagicItems2024FilterForm.test.jsx` → 17/17 pass. Adjacent lanes: `src/components/magic-items/` + `src/components/common/MagicItemCard.smoke.test.jsx` → 28/28 pass. `npm run lint` → zero errors, zero warnings.