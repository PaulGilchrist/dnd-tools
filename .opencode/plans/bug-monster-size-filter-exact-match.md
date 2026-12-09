# Bug: Monster size filter misses compound-size and case-mismatched monsters

### Summary
The Size filter on `/monsters/search` uses exact string equality, so monsters whose `size` value is compound ("Medium or Small") are hidden by EVERY size option, and monsters with a lowercase size value ("large") are missed by the correctly-cased option ("Large"). Confirmed live with element-level probes.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/monsters/search` (any rule version — the monster list is consolidated and version-agnostic).
2. Set **Size = Large**. Observe the list: `gas-spore-fungus` (size "Large") appears, but **Gas Spore** (index `gas-spore`, size stored as lowercase `"large"` in `public/data/monsters.json`) does not — verify with `document.getElementById('gas-spore') === null` while the card is present under Size=All.
3. Set **Size = Medium**, then **Size = Small**. Observe: **Aberrant Cultist**, **Bandit**, **Assassin**, **Archmage**, **Berserker**, etc. (10 monsters whose size is `"Medium or Small"`) appear under NEITHER option — `getElementById('aberrant-cultist')` and `getElementById('bandit')` are null under both Medium and Small, but present under All Sizes.

### Expected behavior
- Filtering by a size should surface every monster whose size includes that size (Gas Spore under Large; "Medium or Small" monsters under both Medium and Small).
- Size matching should be case-insensitive.

### Actual behavior
`useMonsterFilter.js` `showMonster` does `if (filter.size !== 'All' && filter.size !== monster.size) return false;` — exact, case-sensitive equality. The 10 compound-size monsters become unreachable through the size filter, and Gas Spore is missed by "Large".

### Likely location
- App-side (confident): `src/hooks/useMonsterFilter.js` line ~87 — the size predicate. A normalization fix (lowercase + match when the monster's size string contains the selected size, or split on " or ") belongs here.
- **Upstream data fix — belongs in dnd-campaign-suite**: `public/data/monsters.json` contains one lowercase size value (`Gas Spore`, `"size": "large"`) inconsistent with all other entries, and 10 entries with the compound encoding `"Medium or Small"`. The compound encoding may be intentional (stat blocks that allow either size), in which case only the Gas Spore casing is a data defect; the app should still tolerate both. `public/data/` is synced one-way — do not patch here.

### Suggested fix
In `showMonster`, compare case-insensitively and support compound values, e.g.:

```js
if (filter.size !== 'All') {
  const sizes = String(monster.size || '').toLowerCase().split(/\s+or\s+/);
  if (!sizes.includes(filter.size.toLowerCase())) return false;
}
```

Separately, file the Gas Spore `"large"` → `"Large"` casing fix upstream in dnd-campaign-suite (or fix at sync/normalize time in `monsterAdapters.js` if upstream won't change).

### Severity
Minor UX issue / data-integrity adjacent — filters silently hide 11 of 636 monsters for certain size selections with no indication why. Not corrupting, but misleads users doing CR/size-based encounters.