# Bug: Command palette deep-links spells only — monster/item/equipment results land on the lane root, not the entry

### Summary
Selecting a result in the Cmd/Ctrl+K palette navigates to the entry for **Spells** (`/spells?index=<index>` — verified expanding and scrolling), but Monster, Magic item, and Equipment results navigate to the bare lane route with no `?index=` — the selection is lost and the user lands at the top of a 600+ card list.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/` and press **Ctrl+K** (or click the navbar Search button).
2. Type `adult black` → result "Monster · Adult Black Dragon". Press **Enter**.
3. Observe: URL is `http://localhost:5173/dnd-tools/monsters/search` (no `?index=`), no card is expanded (`document.querySelector('.card.active')` → null), page sits at the top of the alphabetical list.
4. Control probe: repeat with `aarakocra` → identical destination URL and zero expansion — selecting different monsters produces no observable difference beyond the lane change.
5. Contrast: type `fireball`, ArrowDown+Enter → URL `http://localhost:5173/dnd-tools/spells?index=fireball`, card expanded, page scrolled (scrollY ≈ 11488). The spell path works; the other three types don't.
6. Same for magic items (`rope of` → "Magic item · Rope of Climbing" → `/magic-items` bare) and equipment.

### Expected behavior
All four entry types deep-link to the selected entry — the lanes already support it: `/magic-items?index=` and `/equipment-items?index=` expand+scroll correctly (verified live this session), and `/monsters/search?index=` at least expands (scroll is separately broken — see bug-monster-deep-link-no-scroll-race.md).

### Actual behavior
Only spell selections carry the entry; monster/item/equipment selections drop it.

### Likely location
Confident: `src/hooks/useSearchIndex.js` lines 20–31 — spells push `path: \`/spells?index=${spell.index}\`` while monsters/magicItems/equipment push bare routes (`'/monsters/search'`, `'/magic-items'`, '/equipment-items'`). The consumer (`src/components/common/CommandPalette.jsx` `select` → `navigate(entry.path)`) is fine.

### Suggested fix
Add the index to the other three paths:
```js
entries.push({ type: 'Monster', name: monster.name, path: `/monsters/search?index=${monster.index}` });
entries.push({ type: 'Magic item', name: item.name, path: `/magic-items?index=${item.index}` });
entries.push({ type: 'Equipment', name: item.name, path: `/equipment-items?index=${item.index}` });
```
Note the monster lane's cold deep link expands but does not scroll (separate bug) — fixing the index here still leaves users mid-page for monsters until that race is fixed.

### Severity
Broken feature (partial) — the palette's core promise ("search … and navigates to the selection", per its own docstring) is met for 1 of 4 entry types; ~90% of indexed entries (monsters+items+equipment vs spells) underdeliver.

## Resolution

**FIX: FIXED — index appended to the three bare paths.** The bug file's "Likely location" and "Suggested fix" were exactly right; no deviation.

### What was actually wrong
- Live repro confirmed all four probes (2026-12-09, ruleVersion=2024, filters default):
  - "adult black" → Enter → `/monsters/search` (no `?index=`), `.card.active` null, scrollY 0, target `#adult-black-dragon` present but unexpanded ✗
  - "rope of" → Enter → `/magic-items` bare, no expansion, scrollY 0 ✗
  - "longsword" → Enter → `/equipment-items` bare, no expansion, scrollY 0 ✗
  - Contrast "fireball" → Enter → `/spells?index=delayed-blast-fireball` (first alphabetical match), card expanded, scrollY 8646 ✓
- `src/hooks/useSearchIndex.js` lines 23–31 pushed bare lane routes for monsters/magic items/equipment while spells (line 21) used the `?index=${...}` template. `CommandPalette.select` → `navigate(entry.path)` was fine, as guessed.
- All three destination lanes already consume `?index=` (exact `item.index` match after `replace(/[\s+]/g, '-')`): `MonsterSearch.jsx:15`, `MagicItems.jsx:96`, `EquipmentItems.jsx:114` — so the fix was purely on the producer side.
- Dual-ruleset check: no sibling fix needed — monsters/magic items/equipment are version-agnostic single datasets (`useMonsters`/`useMagicItems`/`useEquipment`); only spells are version-aware via `useVersionedData`, and that path already worked.

### Files changed
- `src/hooks/useSearchIndex.js` — monster/magic-item/equipment entries now use `` `/monsters/search?index=${monster.index}` ``, `` `/magic-items?index=${item.index}` ``, `` `/equipment-items?index=${item.index}` ``, mirroring the existing spell line's template-literal pattern exactly.
- `src/hooks/useSearchIndex.test.js` (new) — 7 regression tests: per-type `?index=` correctness using real data indices (`adult-black-dragon` hyphenated, `rope_of_climbing` underscored, `longsword`, `fireball`), a "never emits bare lane routes" sweep across all four types, and null/empty-data guards. Verified the test fails against the pre-fix code (4 failed / 3 passed) and passes after.

### Verification
- `npx vitest run src/hooks/useSearchIndex.test.js` → 7 passed.
- `npx vitest run src/hooks/` → 7 files, 139 passed (no unrelated failures).
- `npm run lint` → clean (0 errors, 0 warnings).
- Live re-verification (Playwright, same repro steps, post-fix):
  - "adult black" → Enter → `/monsters/search?index=adult-black-dragon`, `.card.active` = `#adult-black-dragon`, scrollY 2134 ✓ (also scrolled — the separate cold-load scroll race did not reproduce on this warm run; that bug file stands on its own)
  - "rope of" → Enter → `/magic-items?index=rope_of_climbing`, card expanded, scrollY 23690 ✓
  - "longsword" → Enter → `/equipment-items?index=longsword`, card expanded, scrollY 12130 ✓
  - Control probe "aarakocra" → `/monsters/search?index=aarakocra`, card expanded — different monsters now produce observably different destinations ✓
  - Adjacent-behavior sanity: spell selection still works end-to-end (`/spells?index=delayed-blast-fireball`, expanded, scrollY 8646) ✓
- `git status --porcelain public/data/` → clean. localStorage: only `spellFilter2024` was touched (temporarily cleared its `name` field to un-hide the fireball contrast probe, per the playbook filter-persistence pitfall) and restored to its exact pre-probe value; full snapshot diff confirmed zero other key drift.