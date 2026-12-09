# Bug: Monster Lore `?index=` deep links never restore the expanded group (case mismatch, both directions broken)

### Summary
On `/monsters/lore`, clicking a type group writes `?index=Dragon` (title-case display name), but the cold-load effect matches the URL index against lowercase data indices (`dragon`) — so a reload or shared link shows a fully collapsed page. Passing the correct lowercase index (`?index=dragon`) also fails, because the expanded state is compared against the title-case group `type`. Subtype and monster expansions are never seeded from the URL at all.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/monsters/lore`.
2. Click the **Dragon** group header → it expands and the URL becomes `.../monsters/lore?index=Dragon`.
3. Reload the page (or open `http://localhost:5173/dnd-tools/monsters/lore?index=Dragon` in a fresh tab).
4. Observe: the Dragon group is **collapsed** (`#Dragon` lacks the `active` class, "Black Dragons" not in DOM text), `scrollY` stays 0. The app's own URL does not restore its own state.
5. Try the data-correct lowercase form `http://localhost:5173/dnd-tools/monsters/lore?index=dragon` (the `index` in `public/data/monster-types.json` is `dragon`).
6. Observe: still collapsed — `setShownSubtype('dragon')` runs, but the group's expanded check is `shownSubtype === typeGroup.type` where `typeGroup.type` is the display name `Dragon`. Never equal.
7. Try a subtype index `?index=black-dragons` (valid index in `monster-subtypes.json`): nothing expands — the effect only sets `shownSubtype` (group state); subtype/monster expansion uses `shownCard`/`shownMonster`, which are never derived from the URL.

### Expected behavior
A lore deep link should expand the referenced group (and ideally the referenced subtype/monster), scroll it into view, and survive reload — matching the deep-link behavior of `/spells` and `/monsters/search`.

### Actual behavior
No lore deep link ever expands anything, in any casing, for groups, subtypes, or monsters.

### Likely location
Confident:
- `src/components/monsters/MonsterLore.jsx` — the `useEffect` at lines 100–125: `monsterTypesData?.find(subtype => subtype.index === urlIndex)` (data indices are lowercase) and `setShownSubtype(urlIndex)` compared at render time against `typeGroup.type` (display name, title case — see `groupSubtypesByType` in `src/utils/monsterGrouping.js`, `type: displayName`).
- The URL written by `showSubtype` (`setSearchParams({ index })` with `typeGroup.type` = "Dragon") therefore can never match on reload — a write/read casing round-trip failure.
- Secondary: `shownCard` (subtype) and `shownMonster` (monster) are pure state, never seeded from `urlIndex`, so those expansions are not shareable/deep-linkable.
- Note the dead `MONSTER_LORE_FILTER` seeding in the same effect (lines 116–120): the key `monsterLoreFilter` is written with `{category:'All'}` but no UI on this page reads or writes it anymore — vestigial.

### Suggested fix
Normalize both sides through one canonical form (e.g. lowercase-hyphenated) before comparing:
1. In the effect, match `urlIndex` case-insensitively against type/subtype indices AND display names (`normalizeType` from `monsterGrouping.js` already exists — reuse it).
2. Store `shownSubtype` using the same normalized key the render compares on (or compare `normalizeType(shownSubtype) === normalizeType(typeGroup.type)`).
3. Optionally extend the effect to seed `shownCard`/`shownMonster` from `urlIndex` when it matches a subtype/monster index, so any lore entity is deep-linkable.
Add a regression test: navigate to `?index=Dragon` and `?index=dragon`, assert the group is `.active`.

### Severity
Broken feature — shareable deep links (a headline UX feature per the plans' "bookmarks + shareable filters" item) silently do nothing on the lore page; reload mid-session also loses expanded state.