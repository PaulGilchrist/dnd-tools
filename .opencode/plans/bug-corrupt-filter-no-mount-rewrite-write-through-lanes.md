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