# Bug: Monster search "Not Bookmarked" filter shows only bookmarked monsters (inverted)

### Summary
The Bookmarked filter on `/monsters/search` has three options — All, Bookmarked Only, Not Bookmarked — but "Not Bookmarked" behaves identically to "Bookmarked Only": it shows ONLY bookmarked monsters. The predicate ignores the selected value and treats anything other than 'All' as "require bookmarked".

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/monsters/search`.
2. Bookmark two monsters (e.g. Aarakocra and Gas Spore via their `#bookmarked-<index>` checkboxes). `localStorage.monstersBookmarked` becomes `["aarakocra","gas-spore"]`.
3. Leave all other filters at defaults (Size/Type = All, CR 0–30, XP 0–150000, name empty).
4. Set the **Bookmarked** dropdown to **"Not Bookmarked"**.
5. Observe the list: it shows exactly the 2 bookmarked monsters (Aarakocra, Gas Spore) and hides all 634 others — the inverse of what the option promises. Verified via `document.querySelectorAll('.main-content [id^=bookmarked-]')` → only `bookmarked-aarakocra` and `bookmarked-gas-spore`; `localStorage.monstersBookmarked` filter value stored is the string `"false"`.

### Expected behavior
"Not Bookmarked" should show every monster WITHOUT a bookmark (634 of 636 in the repro state).

### Actual behavior
It shows only bookmarked monsters — identical to "Bookmarked Only".

### Likely location
Confident: `src/hooks/useMonsterFilter.js`, `showMonster`:

```js
// Bookmarked filter
if (filter.bookmarked !== 'All' && !monster.bookmarked) {
    return false;
}
```

The value `'false'` (What "Not Bookmarked" stores — see `Monster2024FilterControls.jsx` options `{ value: 'false', label: 'Not Bookmarked' }`) is never distinguished from `'true'`. Any non-'All' value requires `monster.bookmarked`.

### Suggested fix

```js
if (filter.bookmarked === 'true' && !monster.bookmarked) return false;
if (filter.bookmarked === 'false' && monster.bookmarked) return false;
```

(Keep 'All' as no-op.) Check `useMonsterFilter.test.js` for a missing "Not Bookmarked" case — the test suite apparently never covered this option.

### Severity
Broken feature — a filter option returns exactly the wrong set, silently. Users combining it with other filters get confusing empty/misleading results.