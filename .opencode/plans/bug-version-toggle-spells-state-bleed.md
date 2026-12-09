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