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