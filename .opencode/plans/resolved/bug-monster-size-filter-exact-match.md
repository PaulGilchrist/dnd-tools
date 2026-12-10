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

## Resolution

**FIXED — app-side matching logic, as the "Likely location" predicted.** The diagnosis was confirmed verbatim against current code: `src/hooks/useMonsterFilter.js` `showMonster` used exact case-sensitive equality (`filter.size !== monster.size`). Reproduced live before fixing: Size=Large hid `gas-spore` (162 cards), Size=Medium/Small hid all 10 compound `"Medium or Small"` monsters (`aberrant-cultist`, `bandit`, `assassin`, `archmage` all absent; 282/46 cards), while all were present under All (630 cards).

**Root-cause decision (app-side, not UPSTREAM):** the compound `"Medium or Small"` encoding (10 entries in `public/data/monsters.json`) is intentional stat-block data that statblocks legitimately allow either size — the filter should match either component, so the defect is app-side matching. The single lowercase `"large"` (Gas Spore) remains a data-casing quirk in the synced JSON (do not patch locally), but case-insensitive matching in the app tolerates it — no upstream change required for the app to behave correctly.

**Fix:** `showMonster`'s size predicate now lowercases both sides and splits compound values on " or " (mirrors the existing case-insensitive environment/type predicates in the same function):

```js
if (filter.size !== 'All') {
    const sizes = String(monster.size || '').toLowerCase().split(/\s+or\s+/);
    if (!sizes.includes(filter.size.toLowerCase())) {
        return false;
    }
}
```

Legacy-value check (playbook pitfall): the size option vocabulary (`All/Tiny/Small/Medium/Large/Huge/Gargantuan`) has been unchanged since the filter controls were first added (git history of `Monster2024FilterControls.jsx`), so no legacy persisted `size` values needed carving out. The monster lane is a single version-agnostic hook family (`/2024/monsters/search` redirects to the unified route), so no 5e/2024 sibling fix was needed.

**Files changed:**
- `src/hooks/useMonsterFilter.js` — size predicate (above).
- `src/hooks/useMonsterFilter.sizeFilter.test.js` — NEW regression test (7 tests; mirrors `useMonsterFilter.bookmarkedFilter.test.js` conventions): lowercase-Gas-Spore match, compound matches under both Medium and Small, compound rejected under unrelated options, bidirectional case-insensitivity, non-matching singles still hidden, 'All' shows everything, 2024 shape.

**Verification:**
- `npx vitest run src/hooks/useMonsterFilter.sizeFilter.test.js` → 7/7 pass; `src/hooks/` folder → 10 files/167 tests pass; full suite → 137 files/1947 tests pass; `npm run lint` → zero errors/warnings.
- Live re-verification (Playwright, `/dnd-tools/monsters/search`): Size=Large → `gas-spore` card present, **163 cards** (162 + Gas Spore); Size=Medium → all 10 compound monsters present, **292 cards** (282 + 10); Size=Small → **56 cards** (46 + 10); Size=All → 630 cards unchanged. Adjacent sanity: Type=Humanoid alone → 79 cards; Humanoid+Small → 13 cards incl. compound-size `bandit`; reset → 630; zero console errors.
- No localStorage keys left changed (`monsterFilter` back to its exact pre-test snapshot); `git status --porcelain public/data/` clean.