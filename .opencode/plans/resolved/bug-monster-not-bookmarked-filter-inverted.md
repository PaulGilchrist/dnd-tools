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

## Resolution

**FIXED — 2026-12-09.** Reproduced exactly as filed: with `monstersBookmarked = ["aarakocra","gas-spore"]` and the Bookmarked dropdown on "Not Bookmarked" (stored value `"false"`), the list showed only `bookmarked-aarakocra` + `bookmarked-gas-spore` (2 of 630 rendered) — identical to "Bookmarked Only".

### What was actually wrong

Confirmed at `src/hooks/useMonsterFilter.js` `showMonster`: `if (filter.bookmarked !== 'All' && !monster.bookmarked) return false;` treats any non-`'All'` value as "require bookmarked", so `'false'` inverted the option.

**Deviation from the suggested fix:** the suggested strict-`'true'`/`'false'` predicate would have silently changed the meaning of a legacy persisted value. Git history shows the pre-refactor monster filter UI (`FilterControls.jsx` at cda758e, `bookmarkedOptions = ['Bookmarked']`) persisted the literal string `'Bookmarked'` into `monsterFilter`, and `useMonsterFilter.test.js` (two bookmarked tests) locked that vocabulary in. The implemented fix carves out only `'false'` and preserves all prior semantics for every other non-`'All'` value (`'true'`, legacy `'Bookmarked'`, any junk), so no existing behavior or test changes:

```js
if (filter.bookmarked === 'false') {
    if (monster.bookmarked) {
        return false;
    }
} else if (filter.bookmarked !== 'All' && !monster.bookmarked) {
    return false;
}
```

Dual-ruleset: single fix site — monster search is version-agnostic (consolidated 636-monster list); `MonsterSearch.jsx` drives both 5e and 2024 lanes through this one hook, and the new test covers the 2024 monster shape too. Equipment/magic-items use the same `!== 'All'` pattern but their dropdowns only offer All/Bookmarked (no `'false'` option exists there) — unaffected; option parity is a separate backlog item.

### Files changed

- `src/hooks/useMonsterFilter.js` — bookmarked predicate (above).
- `src/hooks/useMonsterFilter.bookmarkedFilter.test.js` — NEW regression test (disambiguated suffix, mirroring the `Monster2024FilterControls.crDecimals.test.jsx` precedent): locks `'false'` hides bookmarked/shows unbookmarked, `'false'` ≠ `'true'` (disjoint sets), `'true'` unchanged, legacy `'Bookmarked'` unchanged, `'All'` no-op, 2024 shape.

### Verification

- **Live repro re-run** (Playwright, bookmarks Aarakocra + Gas Spore): "Not Bookmarked" → **628 shown**, `bookmarked-aarakocra`/`bookmarked-gas-spore` hidden, goblin shown; "Bookmarked Only" → exactly the 2 bookmarked; "All" → 628+2 = 630. (Rendered total is 630, not 636, because 6 monsters — archlich, godzilla, jormungandr, tarrasque, tiamat, typhon — carry XP 155,000 > the default XP-max 150,000 and are excluded even under "All"; pre-existing, unrelated. The bug file's "634 of 636" understated this by 6.)
- `npx vitest run src/hooks/useMonsterFilter.bookmarkedFilter.test.js` → 6/6 pass.
- `npx vitest run src/hooks` → 9 files / 160 tests pass (pre-existing `useMonsterFilter.test.js` untouched and green, including its legacy-`'Bookmarked'` tests).
- `npx vitest run src/components/monsters src/components/2024/monsters` → 13 files / 155 tests pass.
- `npm run lint` → zero errors, zero warnings.
- `public/data/` untouched (`git status --porcelain public/data/` empty); localStorage restored exactly (`monsterFilter` byte-identical to pre-probe snapshot, `monstersBookmarked` removed since it did not exist before).

## Summary

Fix the inverted "Not Bookmarked" monster filter: `useMonsterFilter.showMonster` treated any non-`'All'` bookmarked value as "require bookmarked", so "Not Bookmarked" (`'false'`) returned exactly the bookmarked set. Carve out `'false'` to hide bookmarked monsters while preserving `'true'` and the legacy persisted `'Bookmarked'` value; add regression tests locking all bookmarked-filter option values.