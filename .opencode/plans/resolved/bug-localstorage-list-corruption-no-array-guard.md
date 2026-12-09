# Bug: Wrong-type localStorage list values (known/prepared spells) silently corrupt on next mutation — no Array guard

### Summary
`useSpellPersistence` and `useBookmarks` read their localStorage lists with `getLocalStorageItem(key) || []` and never validate the shape. If the stored value is a bare JSON string (hand-edited, or written by another app on the shared origin), the first mutation spreads the string into individual characters and permanently corrupts the list — observed live: `spellsKnown` went from `"fire-bolt"` to `["f","i","r","e","-","b","o","l","t","acid-splash"]` and Fire Bolt silently lost its known status.

### Steps to reproduce
1. On `http://localhost:5173/dnd-tools/spells` (rule version 5e), set a wrong-type value: `localStorage.setItem('spellsKnown', '"fire-bolt"')` (a JSON *string*, not an array).
2. Reload `/dnd-tools/spells`. Boot survives: Fire Bolt's Known checkbox renders **checked** (accidentally — `String.prototype.includes` matches), page shows no error.
3. Mark any other spell Known (e.g. Acid Splash).
4. Inspect `localStorage.spellsKnown` → `["f","i","r","e","-","b","o","l","t","acid-splash"]` — the string was character-spread by `[...knownSpells, index]` in `addKnown`.
5. Observe Fire Bolt's Known checkbox is now **unchecked** — the original entry is gone, replaced by 9 junk characters. The corruption persists across reloads.

### Expected behavior
Either reject/normalize malformed list values at read time (fall back to `[]`, like `sanitizeFilter` already does for filter objects), or at minimum never write character-spread garbage.

### Actual behavior
Silent, persistent data corruption triggered by the first user mutation after a wrong-type boot. No console warning, no UI feedback.

### Likely location
Confident:
- `src/hooks/useSpellPersistence.js` lines 9–10: `useState(() => getLocalStorageItem(knownKey) || [])` — no `Array.isArray` check; `addKnown`/`removeKnown`/`addPrepared`/`removePrepared` then spread/filter the bad value.
- Same pattern in `src/hooks/useBookmarks.js` line 11 (`getLocalStorageItem(storageKey) || []`), `src/hooks/useMonsterBookmarks.js`, and the `bookmarkedIndexes` initializers in `MagicItems.jsx` (~line 60) / `EquipmentItems.jsx` (~line 75).
- Note the codebase already has the right tool for objects: `sanitizeFilter` in `src/utils/localStorage.js` — there is no array-shaped equivalent.

### Suggested fix
Add a tiny normalizer and use it at every list read site:

```js
export const getLocalStorageList = (key) => {
  const v = getLocalStorageItem(key);
  return Array.isArray(v) ? v : [];
};
```

(Optionally `console.warn` on wrong-type so hand-edits are discoverable.) Filter objects are already protected by `sanitizeFilter`; this closes the same hole for the four list keys families (known/prepared/bookmarks × versions).

### Severity
Minor UX issue / robustness gap — requires a manually corrupted (or foreign-app-written) value to trigger, but the failure is silent, persistent, and destroys user data with zero feedback. The MCP browser profile demonstrated real-world plausibility: the shared `localhost:5173` origin already carries foreign keys (`encounterFilter`, `namesFilter`, `namesBookmarked`) from other local apps.

## Resolution

**Outcome: FIXED (2026-12-09).** The diagnosis was accurate: all five list read sites loaded with `getLocalStorageItem(key) || []` and no `Array.isArray` guard, so a wrong-type stored value (bare JSON string) flowed straight into spread/`includes` operations. Not data-caused — `public/data/` untouched.

**Fix** (the suggested `getLocalStorageList` normalizer, placed next to `sanitizeFilter` in `src/utils/localStorage.js`; wrong-type values fall back to `[]` and `console.warn` so hand-edits are discoverable):

- `src/utils/localStorage.js` — new `getLocalStorageList(key)` export (array passthrough; `[]` + warn for missing/malformed/wrong-type).
- `src/hooks/useSpellPersistence.js` — known/prepared initializers use `getLocalStorageList` (covers both 5e and 2024 via versioned keys).
- `src/hooks/useBookmarks.js` — bookmarked initializer uses `getLocalStorageList`.
- `src/hooks/useMonsterBookmarks.js` — same.
- `src/components/magic-items/MagicItems.jsx` — `bookmarkedIndexes` initializer uses `getLocalStorageList` (dead try/catch removed; the now-unneeded `eslint-disable max-lines-per-function` directive dropped — it triggered an unused-directive lint warning).
- `src/components/equipment-items/EquipmentItems.jsx` — same.

**Tests** (regression locks the exact char-spread scenario: wrong-type boot → `[]` → mutation writes a clean array):

- `src/utils/localStorage.test.js` — `getLocalStorageList` unit block (missing/array/string/number/object/invalid-JSON).
- `src/hooks/useSpellPersistence.test.js` — mock factory extended with a delegating `getLocalStorageList`; new "wrong-type localStorage values" block (known + prepared init, `addKnown`/`addPrepared` produce `['acid-splash']`, not `["f","i","r",…]`).
- `src/hooks/useBookmarks.test.js` — NEW file (no prior test existed); toggle/isBookmarked coverage + wrong-type regression.
- `src/hooks/useMonsterBookmarks.test.js` — factory extended + wrong-type regression.
- `src/components/magic-items/MagicItems.test.jsx` — factory extended; wrong-type init (no substring-match bookmark) + clean-array mutation regression.
- `src/components/equipment-items/EquipmentItems.test.jsx` — factory restructured so `getLocalStorageList` delegates to the same mocked `getLocalStorageItem` instance (test `mockImplementation` overrides keep flowing); wrong-type init + clean-array mutation regression.

**Verification:**

- Live repro re-run (Playwright, `/dnd-tools/spells`, 5e): `spellsKnown = '"fire-bolt"'` → reload → Fire Bolt Known now renders **unchecked** (wrong-type value rejected at read; previously it accidentally rendered checked via `String.includes`) with console warning `localStorage key "spellsKnown" does not hold an array; ignoring stored value.` Clicking Acid Splash Known wrote `["acid-splash"]` (previously `["f","i","r","e","-","b","o","l","t","acid-splash"]` with Fire Bolt lost).
- Sanity: normal known-flow unaffected (add Fire Bolt → reload → both persist checked); magic-items bookmark flow unaffected (bookmark → reload → stays checked).
- `npx vitest run` on touched folders: utils+hooks 64/64, magic-items+equipment 207/207, hooks+spells+MonsterSearch 172/172 — all pass.
- `npm run lint`: 0 errors, 0 warnings.
- localStorage restored to the pre-probe snapshot exactly (created `spellsKnown`/`magicItemsBookmarked` removed; `ruleVersion` restored to its original `"2024"`); `git status --porcelain public/data/` empty.

**Observed but out of scope:** `Feats2024.jsx` / `Races2024.jsx` reference `LOCAL_STORAGE_KEYS.FEAT_FILTER_2024` / `RACES_FILTER_2024`, which do not exist in `LOCAL_STORAGE_KEYS` (reads resolve to the literal key `"undefined"`). Pre-existing, unrelated to this bug — flagged for a separate ticket.