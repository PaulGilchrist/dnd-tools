# Bug: Rule-version toggle mid-session bleeds stale spell state and destroys the other version's saved lists

### Summary
Switching the rule version (5e ↔ 2024) while on `/spells` does not reload version-keyed state (filter, known, prepared, bookmarks) from the newly-active version's localStorage keys. The stale state stays visible, gets written across into the other version's key on the next mutation, and can permanently destroy a saved known/prepared list. Confirmed live with actual data loss.

### Steps to reproduce
1. Start with rule version **2024** active on `http://localhost:5173/dnd-tools/spells`.
2. Mark **Fire Bolt** as Known (and Prepared). Verify `localStorage.spellsKnown2024 === '["fire-bolt"]'`.
3. Click the **5e** button in the nav version toggle. Still on `/spells` (no page reload).
4. Observe: Fire Bolt's card still shows Known **and** Prepared checked, even though `localStorage.spellsKnown` / `spellsPrepared` (5e keys) are absent — the 2024 lists are bleeding into the 5e view.
5. Uncheck Fire Bolt's Known box (5e view). `localStorage.spellsKnown` becomes `[]` (write to the 5e key from stale state); `spellsKnown2024` still holds `["fire-bolt"]`.
6. Switch back to **2024**. Observe: Fire Bolt now shows **Unknown** in the UI, while `spellsKnown2024` still holds `["fire-bolt"]` — UI and stored data disagree.
7. Filter name to "acid splash" and mark **Acid Splash** Known (2024 view).
8. Inspect `localStorage.spellsKnown2024` → now `'["acid-splash"]'`. **Fire Bolt is permanently gone from the 2024 known list.** A full page reload does not restore it.

Secondary observation (same root cause, milder): the filter form itself also keeps the stale version's filter UI after a toggle, and the `useEffect` in `Spells.jsx` immediately overwrites the newly-active version's saved filter key (`spellFilter` / `spellFilter2024`) with the stale filter object — observed: 5e's `spellFilter` picked up `"status":"Known"` that was only ever set under 2024.

### Expected behavior
Toggling the rule version should swap the visible filter/known/prepared/bookmarked state to that version's persisted lists (as `Races.jsx` already does with its `useEffect` on `[racesData, ruleVersion]`), and mutations should only ever write to the currently-active version's keys.

### Actual behavior
State is initialized from the versioned key once at mount (`useState(() => ...)`) and never reloaded when `ruleVersion` changes. Mutations write the stale list into the new version's key, clobbering whatever was stored there. Demonstrated data loss: `spellsKnown2024` went from `["fire-bolt"]` to `["acid-splash"]` with no user action targeting Fire Bolt under 2024.

### Likely location
Confident:
- `src/hooks/useSpellPersistence.js` — `knownSpells`/`preparedSpells` initialized via `useState(() => getLocalStorageItem(knownKey) || [])`; no `useEffect` re-reading `knownKey`/`preparedKey` when `ruleVersion` changes.
- `src/components/spells/Spells.jsx` — same pattern for `filter` (lines ~29-44): mount-only `useState` init plus an effect that writes on `[filterKey, filter]` change, which fires the stale-value write when `filterKey` changes.
- `src/hooks/useBookmarks.js` — mount-only init with a caller-supplied (versioned) key; spell bookmarks (`spellsBookmarked` / `spellsBookmarked2024`) have the same bleed (not individually reproduced, but the code path is identical).
- Correct contrast already in the codebase: `src/components/rules/Races.jsx` lines ~33-40 reload the filter from the versioned key in a `useEffect` keyed on `ruleVersion`.
- `src/components/rules/Feats.jsx` has a milder instance: switching 5e→2024 mid-session leaves `filter` state at `{ name: '' }` (the 5e init value) instead of the saved 2024 filter, until remount.

### Suggested fix
Add a version-change effect mirroring the Races pattern, e.g. in `useSpellPersistence`:

```js
useEffect(() => {
  setKnownSpells(getLocalStorageItem(knownKey) || []);
  setPreparedSpells(getLocalStorageItem(preparedKey) || []);
}, [knownKey, preparedKey]);
```

and in `Spells.jsx` reload `filter` from `filterKey` (falling back to defaults, and respecting any URL params) when `filterKey` changes — guarding the save effect so it doesn't write the stale value before the reload lands. For `useBookmarks`, either re-read on `storageKey` change or have `Spells.jsx` remount it via a `key={ruleVersion}`-style reset. Alternatively/additionally, `RuleVersionProvider` could key the routed subtree by `ruleVersion` to force a clean remount — simplest blanket fix, at the cost of refetching data on toggle.

### Severity
**Data integrity risk.** User-marked known/prepared spell lists are silently destroyed by a version toggle plus an unrelated edit in the other version. No error is shown; the loss is invisible until noticed.

## Resolution

**Status: FIXED.** Root cause confirmed as diagnosed (client-side state, not `public/data/`): mount-only `useState(() => …)` initialization of the version-keyed lists/filter/bookmarks, with no reload when `ruleVersion` changes the storage keys — plus the Spells filter save effect (`[filterKey, filter]` deps) firing with the stale filter on the toggle commit. Reproduced live first (all 8 repro steps + both-direction filter clobber), then fixed.

### What was actually wrong vs. the original guess
- The "Likely location" list was accurate for the three code files. Two corrections to the surrounding claims:
  - The Races contrast was weaker than stated: `Races.jsx`'s `useEffect` on `[racesData, ruleVersion]` only **seeds** the localStorage default — it never reloads component state (Races holds no filter state). The codebase's real established pattern for "re-sync local state when an external value changes" is `MonsterCard.jsx`'s previous-value `useRef` + guarded effect.
  - The suggested `useEffect`-on-`[knownKey, preparedKey]` fix was not used as written: (a) an effect that re-reads unconditionally also fires on mount, breaking the existing `mockReturnValueOnce` test convention and re-reading on every mount; (b) for `Spells.jsx`'s filter, an effect-based reload cannot stop the save effect from firing with the stale filter on the toggle commit — the only order-independent, lint-clean guard is a render-phase state adjustment (see below).

### Fix (mirrors existing patterns)
- `src/hooks/useSpellPersistence.js` — key-change reload via `knownKeyRef`/`preparedKeyRef` + guarded `useEffect` (exact MonsterCard `expandRef` pattern): when `ruleVersion` changes the keys, `knownSpells`/`preparedSpells` reload from the newly-active version's keys; mount is a no-op.
- `src/hooks/useBookmarks.js` — same `storageKeyRef` + guarded effect pattern for the bookmarks list.
- `src/components/spells/Spells.jsx` — filter init extracted into `loadSpellFilter(filterKey, searchParams)` (URL params → saved filter → defaults, unchanged semantics); on `filterKey` change the filter reloads via a **render-phase** update (`filterKeyLoaded` state, React's "adjusting state when a prop changes" pattern). Render-phase (not effect) was chosen deliberately: with the save effect's honest `[filterKey, filter]` deps, an effect-based reload still lets the save effect write the stale filter into the new key during the toggle commit; the guarded-state variants either depend on effect declaration order or trip `react-hooks/set-state-in-effect` (eslint-plugin-react-hooks v7 — both verified empirically with lint probes). Render-phase adjustment makes the stale pairing structurally impossible.
- Left untouched: `src/components/2024/spells/Spells.jsx` (dead code — `/2024/spells` redirects to `/spells`; it references a `SPELL_FILTER_2024` key that no longer exists) and `Feats.jsx`'s milder stale-filter-UI instance (no data loss there — its seed effect is guarded; out of scope for the minimal fix).

### Regression tests (all lock the exact broken behavior)
- `src/hooks/useSpellPersistence.test.js` — +3 tests: toggle reloads known/prepared from the new keys; mutations after toggle write only the active key; `removeKnown` under 5e after a 2024→5e toggle never touches `spellsKnown2024` (the data-loss repro).
- `src/hooks/useBookmarks.test.js` — +2 tests: key change reloads the list; toggle after a key change writes only the new key.
- `src/components/spells/Spells.test.jsx` — **new file**, 4 tests: filter reloads from the newly-active version key; the save effect never writes the previous version's filter into the 5e key (2024→5e) nor into `spellFilter2024` (5e→2024); known/prepared/bookmarked swap to the new version's lists on toggle and back (both directions).

### Verification
- **Live re-repro (Playwright, both directions, against `http://localhost:5173/dnd-tools/spells`):**
  - 2024 (fire-bolt Known+Prepared stored) → click 5e: Fire Bolt now shows **unchecked** (was: bled-checked); no stale write to `spellsKnown`/`spellsPrepared`.
  - Data-loss sequence: mark Acid Splash known under 5e → only `spellsKnown` written (`["acid-splash"]`); toggle back to 2024 → Fire Bolt shows **Known+Prepared again** and `spellsKnown2024`/`spellsPrepared2024` still hold `["fire-bolt"]` — **no data loss** (was: `["acid-splash"]`, fire-bolt permanently destroyed).
  - Filter clobber, both directions with distinct saved filters (2024 `name:"fire"`, 5e `name:"mage"`): each toggle swaps the UI filter to the newly-active version's saved filter, and neither `spellFilter` nor `spellFilter2024` ever receives the other version's filter.
  - Bookmarks: `spellsBookmarked2024=["fire-bolt"]` survives a 5e round-trip; 5e key untouched; re-checked on toggle back.
  - Adjacent sanity: `?index=fire-bolt` deep link still expands (`.card.active`); Races renders 20 cards under both versions; Feats renders its 2024 filter form; zero console errors.
- **Tests:** touched-area run (`src/hooks` + `src/components/spells`) 183/183 passed; full suite **1986/1986 passed**.
- **Lint:** `npm run lint` — zero errors, zero warnings.
- **Hygiene:** all 9 probed localStorage keys (`ruleVersion`, `spellFilter`, `spellFilter2024`, `spellsKnown`, `spellsPrepared`, `spellsBookmarked`, `spellsKnown2024`, `spellsPrepared2024`, `spellsBookmarked2024`) restored to exact pre-probe values; `git status --porcelain public/data/` clean. (Note: `featFilter` holds the app's own default — the Feats lane's guarded seed may have created it during a smoke visit; harmless, self-healing app state, left in place.)
- New playbook pitfall recorded: `rerender(sameElement)` no-op / React same-element bailout in component tests (cost one test cycle while writing `Spells.test.jsx`).