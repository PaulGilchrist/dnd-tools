# bug: wrong-typed persisted filter fields crash lanes with no in-app recovery

### Summary
A persisted filter object that is valid JSON but carries a wrong-type field (e.g. `name: 123`) passes through `sanitizeFilter` (which repairs only null/undefined, never types), reaches lane predicates that call string methods on it, and throws a TypeError into the ErrorBoundary. "Try again" cannot recover — the retry reloads the same corrupt value — so the lane+version is stuck in a crash loop until storage is hand-repaired or the user switches to a rule version whose key happens to be clean.

### Steps to reproduce
1. Dev server, rule version 2024, on `/dnd-tools/spells`.
2. In devtools (or via console): `localStorage.setItem('spellFilter2024', JSON.stringify({castingTime:'All',class:'All',levelMin:'abc',levelMax:{},name:123,status:'All'}))` then hard-reload.
3. Observe the Spells lane.
4. Click "Try again" on the error state; click 5e then 2024 in the nav; observe recovery behavior each time.
5. CONTROL (second instance): set `monsterFilter` (unversioned key) to the same shape with `name: 123`, load `http://localhost:5173/dnd-tools/monsters/search` — same crash. CONTROL (negative): with the 5e key `spellFilter` left valid, switching to 5e renders 341 cards cleanly — the crash is key-specific, proving the corrupt value (not the lane) is the trigger.

### Expected behavior
Consistent with the app's established corrupt-state tolerance contract — malformed JSON falls back to defaults (`getLocalStorageItem` catch), non-array list values warn and return `[]` (`getLocalStorageList`), stale filter fields are dropped (`sanitizeFilter` defaults-only copy), and a garbage `ruleVersion` at least auto-recovers on any valid version click. A wrong-type filter field should likewise be repaired to a type-appropriate default at load (or the lane should fall back to defaults), and/or the error state should offer a "Reset filters" escape.

### Actual behavior
- Spells under 2024: `TypeError: filter.name.toLowerCase is not a function` at `filterSpells` (`src/hooks/useSpellFilter.js`, name-filter line; stack reported `:44:75` via Vite transform) → ErrorBoundary "Something went wrong", 0 cards, 2 console errors.
- Monster search: same crash (`src/hooks/useMonsterFilter.js:82` — `filter.name.toLowerCase()`), ErrorBoundary, 0 cards.
- "Try again": re-crashes (retry re-renders the same corrupt filter — 0 cards, error state persists).
- Version switch: recovers ONLY when the sibling version's key is clean (5e → 341 cards; back to 2024 → crash again). No in-app affordance clears the corrupt key.
- Numeric fields degrade INCONSISTENTLY instead of crashing: `levelMin: 'abc'` / `levelMax: {}` pass the `<`/`>` comparisons silently (NaN → every spell matches), so one corrupt field type crashes the lane while another silently no-ops.

### Likely location
CONFIDENT: root cause is `sanitizeFilter` in `src/utils/localStorage.js` — it copies any non-null `saved[key]` without checking it matches the default's type. Crashing consumers (grep-confirmed same pattern, `filter.name` as `.toLowerCase()` receiver): `src/hooks/useSpellFilter.js:52`, `src/hooks/useMonsterFilter.js:82`, `src/components/magic-items/MagicItems.jsx:42`, `src/components/rules/Feats.jsx:81`, `src/components/equipment-items/EquipmentItems.jsx:40` (its `(filter.name || '')` guard does NOT cover truthy non-strings like `123`). `Maneuvers2024.jsx:46` uses component-local state (always a string) and is safe. Only the spells and monsters instances were live-confirmed; the other three are same-pattern inference, not yet reproduced.

### Suggested fix
Teach `sanitizeFilter` about types: for each default key, if `typeof saved[key] !== typeof defaults[key]` (primitives), keep the default instead — plus a `Number.isFinite` check for number defaults so `'abc'`/`{}`/`Infinity` are rejected. That fixes every lane at once since they all funnel through it. CAVEATS: (1) several test files `vi.mock` `utils/localStorage` with hand-mirrored `sanitizeFilter` implementations (see playbook pitfall) — the mocks must mirror the new behavior; (2) consider a companion UX escape: an ErrorBoundary action or lane-level "Reset filters" that removes the lane's filter key, so ANY future persistence crash is recoverable in-app.

### Severity
Minor UX issue — the trigger is hand-edited/foreign storage (normal UI paths only write type-correct values), and the ErrorBoundary shows friendly copy rather than a white screen. Rated above a cosmetic note because the crash is STICKY (Try again loops, no in-app reset) and the `localhost:5173` origin is shared with other local apps whose keys have been observed leaking in — a foreign write to a filter key would brick that lane for the user with no UI escape.