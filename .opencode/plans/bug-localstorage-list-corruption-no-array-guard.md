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