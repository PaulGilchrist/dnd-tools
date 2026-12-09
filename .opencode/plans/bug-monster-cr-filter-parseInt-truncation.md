# Bug: Monster search Challenge Rating inputs truncate decimals (parseInt on step=0.25 fields)

### Summary
The CR min/max number inputs on `/monsters/search` declare `step="0.25"` but their change handlers run `parseInt(value, 10)`, so fractional CRs (0.5, 2.5, 0.25…) are silently truncated to integers — the typed value visibly snaps back (2.5 → 2) and the filter can never express sub-integer CR bounds. Clearing a field stores `NaN` (serialized as `null`).

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/monsters/search`.
2. In the **Challenge Rating** max input (`#challengeRatingMax`, which has `min="0" max="30" step="0.25"`), type `2.5`.
3. Observe: the input immediately re-renders showing `2`, and `localStorage.monsterFilter` stores `"challengeRatingMax": 2`. Monsters with CR between 2 and 2.5 (e.g. CR 2¼ / 2.25 encounters) are silently excluded from what the user believes is a "≤ 2.5" filter.
4. Type `0.5` into the same field → snaps to `0` (observed live: stored `"challengeRatingMax": 0`), excluding every CR>0 monster from a filter the user set to include them.
5. Clear the field (select-all + delete): `localStorage.monsterFilter` stores `"challengeRatingMax": null` — `parseInt('')` is `NaN`, and `JSON.stringify(NaN)` is `"null"`. In-session the NaN makes the max check pass everything (`cr > NaN` is false), and after reload `sanitizeFilter` restores the default 30 — mostly benign, but the stored `null` is not a valid filter value.

### Expected behavior
A field offering `step="0.25"` should accept fractional values (CR 1/8, 1/4, 1/2, 0.5 etc. are core to 5e/2024 encounters); an emptied field should fall back to the documented default (30 for max, 0 for min) rather than store `null`/NaN.

### Actual behavior
Decimals truncated via `parseInt`; cleared fields serialize as `null`.

### Likely location
Confident: `src/components/2024/monsters/Monster2024FilterControls.jsx` lines 52–66 — `handleChallengeMinChange`/`handleChallengeMaxChange` (and the XP handlers) all use `parseInt(value, 10)`. CR needs `Number(value)` (or `parseFloat`) with an `''`→default guard; XP integers are less affected but share the NaN-on-clear path. Note `useMonsterFilter.js` `showMonster` already has `=== ''` fallbacks that can never fire because state holds NaN instead of ''.

### Suggested fix
```js
const handleChallengeMaxChange = (value) => {
    updateFilter('challengeRatingMax', value === '' ? 30 : Number(value));
};
```
(and symmetric for min/XP). Verify `parseChallengeRating` comparisons still line up for string CRs like "1/8".

### Severity
Minor UX issue with data-correctness edge — filters silently misbehave for fractional CRs, which are common in encounter building. No corruption; values recover on reload via sanitizeFilter defaults.