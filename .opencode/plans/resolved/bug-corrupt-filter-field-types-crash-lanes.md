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
- Monster search: same crash (`src/hooks/useMonsterFilter.js` — `filter.name.toLowerCase()` in `showMonster`; runtime stack reported `:80:78` via Vite transform, grep line 82), ErrorBoundary, 0 cards. Both crash signatures were independently captured in the Vite dev-server log (server-side client-console relay) during the run.
- "Try again": re-crashes (retry re-renders the same corrupt filter — 0 cards, error state persists).
- Version switch: recovers ONLY when the sibling version's key is clean (5e → 341 cards; back to 2024 → crash again). No in-app affordance clears the corrupt key.
- Numeric fields degrade INCONSISTENTLY instead of crashing: `levelMin: 'abc'` / `levelMax: {}` pass the `<`/`>` comparisons silently (NaN → every spell matches), so one corrupt field type crashes the lane while another silently no-ops.

### Likely location
CONFIDENT: root cause is `sanitizeFilter` in `src/utils/localStorage.js` — it copies any non-null `saved[key]` without checking it matches the default's type. Crashing consumers (grep-confirmed same pattern, `filter.name` as `.toLowerCase()` receiver): `src/hooks/useSpellFilter.js:52`, `src/hooks/useMonsterFilter.js:82`, `src/components/magic-items/MagicItems.jsx:42`, `src/components/rules/Feats.jsx:81`, `src/components/equipment-items/EquipmentItems.jsx:40` (its `(filter.name || '')` guard does NOT cover truthy non-strings like `123`). `Maneuvers2024.jsx:46` uses component-local state (always a string) and is safe. Only the spells and monsters instances were live-confirmed; the other three are same-pattern inference, not yet reproduced.

### Suggested fix
Teach `sanitizeFilter` about types: for each default key, if `typeof saved[key] !== typeof defaults[key]` (primitives), keep the default instead — plus a `Number.isFinite` check for number defaults so `'abc'`/`{}`/`Infinity` are rejected. That fixes every lane at once since they all funnel through it. CAVEATS: (1) several test files `vi.mock` `utils/localStorage` with hand-mirrored `sanitizeFilter` implementations (see playbook pitfall) — the mocks must mirror the new behavior; (2) consider a companion UX escape: an ErrorBoundary action or lane-level "Reset filters" that removes the lane's filter key, so ANY future persistence crash is recoverable in-app.

### Severity
Minor UX issue — the trigger is hand-edited/foreign storage (normal UI paths only write type-correct values), and the ErrorBoundary shows friendly copy rather than a white screen. Rated above a cosmetic note because the crash is STICKY (Try again loops, no in-app reset) and the `localhost:5173` origin is shared with other local apps whose keys have been observed leaking in — a foreign write to a filter key would brick that lane for the user with no UI escape.

## Resolution

**Outcome: FIXED (2026-12-10).** The "Likely location" diagnosis was confirmed — root cause was `sanitizeFilter` in `src/utils/localStorage.js` copying any non-null `saved[key]` without a type check. Not a data issue: the corrupt values live in localStorage (hand-edited/foreign writes), `public/data/` untouched (`git status --porcelain public/data/` clean).

**Pre-fix repro re-confirmed live** (Playwright, persistent profile): corrupt `spellFilter2024` (`name:123`, `levelMin:'abc'`, `levelMax:{}`) under 2024 → ErrorBoundary + `TypeError: filter.name.toLowerCase is not a function` at `filterSpells` (`:44:75` via Vite transform), 0 cards; "Try again" re-crashed; 5e rendered 341 cards; back to 2024 re-crashed. CONTROL: corrupt `monsterFilter` → same crash at `showMonster` (`:80:78` via Vite transform — matching the QA-run's corrected stack reference).

**Fix** (`src/utils/localStorage.js`): `sanitizeFilter` now type-checks each saved value against its default's type — string defaults keep strings; number defaults keep finite numbers AND `''` (the cleared-numeric-input sentinel the monster CR/XP lanes persist, locked by `bug-monster-cr-filter-parseInt-truncation.md`); NaN/Infinity and any other type are repaired to the default. Repaired keys are `console.warn`'d once (naming the keys), mirroring `getLocalStorageList`'s discoverability philosophy. DEVIATION from the suggested fix: the naive strict-`typeof` version would have rejected the legitimate `''` persisted for monster numeric fields and regressed the cleared-input contract — the number branch carves that sentinel out explicitly. Bonus: the `Number.isFinite` check also repairs `?levelMin=abc` URL input (`paramsToFilter`'s `Number('abc')` → NaN, the only non-JSON path to a NaN number), closing the "numeric fields degrade INCONSISTENTLY" note for the URL path. The suggested companion UX escape (ErrorBoundary "Reset filters") was NOT implemented — minimal fix only; type repair satisfies the Expected behavior's "repaired to a type-appropriate default at load" branch, and every lane's mount-time save rewrites the cleaned filter, so the stickiness is gone. Optional follow-up if a future persistence crash class appears.

**Dual-ruleset:** the single shared fix covers 5e + 2024 — every crashing consumer (spells, monsters, magic-items, feats, equipment) funnels through `sanitizeFilter`; `Maneuvers2024`'s component-local state is unaffected; Races seeds its key directly and never reads it back through the predicate.

**Test mocks synced** (playbook pitfall — hand-mirrored copies would have gone stale): 7 test files switched from full-replacement/hand-mirrored `vi.mock` of `utils/localStorage` to `importOriginal` + selective overrides (real `sanitizeFilter` + real key strings flow through; only storage functions replaced, store-delegating `getLocalStorageList` kept): `useMonsterFilter.test.js`, `useMonsterFilter.bookmarkedFilter.test.js`, `useMonsterFilter.sizeFilter.test.js`, `MonsterSearch.hiddenDeepLink.test.jsx`, `Spells.test.jsx`, `EquipmentItems.test.jsx`, `MagicItems.test.jsx`.

**Regression tests:**
- `src/utils/localStorage.test.js` — new `describe('sanitizeFilter')` (8 tests): the exact corrupt shape from this bug repairs to defaults; per-key repair keeps type-correct fields; NaN/Infinity rejected; `''` sentinel kept for number defaults; stale-key drop + null-fill contracts preserved; warn-once-listing-keys + silence-when-clean.
- `src/hooks/useMonsterFilter.test.js` — hook-level lock: corrupt saved fields repaired, `showMonster` (the live crash site) no longer throws.
- `src/components/spells/Spells.test.jsx` — lane-level lock: corrupt `spellFilter2024` renders both spells + default Name input, and the mount-time save persists the repaired filter.

**Verification:**
- Tests: `localStorage.test.js` 28/28; the 7 touched files 133/133; FULL suite 148 files / 2086 tests passed; `npm run lint` zero errors/warnings.
- Live re-verification (same corrupt values still in storage, fresh loads): `/spells` under 2024 → 394 cards, no ErrorBoundary, Name input `''`, corrupt `spellFilter2024` rewritten repaired on mount; `/monsters/search` → 630 cards (documented default XP-cap count), `monsterFilter` rewritten repaired; console showed 0 errors and only the designed warning `sanitizeFilter: ignoring wrong-typed saved value(s) [levelMin, levelMax, name] — using defaults.`
- Adjacent sanity (non-crashing lane): magic-items loaded 415 cards, name filter `bag` → 7 cards, and a full reload preserved the type-correct filter (`name:'bag'`, 7 cards) — no over-repair of legitimate values.
- localStorage hygiene: 7-key snapshot restored exactly (restored `magicItemsFilter`, removed the session-created `monsterFilter`, 6 keys already matching), zero foreign keys touched, final listing diffed clean.

**Files changed:** `src/utils/localStorage.js` (fix), `src/utils/localStorage.test.js`, `src/hooks/useMonsterFilter.test.js`, `src/hooks/useMonsterFilter.bookmarkedFilter.test.js`, `src/hooks/useMonsterFilter.sizeFilter.test.js`, `src/components/monsters/MonsterSearch.hiddenDeepLink.test.jsx`, `src/components/spells/Spells.test.jsx`, `src/components/equipment-items/EquipmentItems.test.jsx`, `src/components/magic-items/MagicItems.test.jsx`, `docs/test-setup-playbook.md` (pitfall #115 stale-crash-signature amendment + new mock-staleness/sentinel pitfall).