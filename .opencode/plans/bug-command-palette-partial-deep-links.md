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