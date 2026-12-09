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

## Resolution

**FIXED 2026-12-09.** Root cause confirmed exactly as guessed, with one extra detail:

1. **Case-sensitive match against data indices only** — the effect did `monsterTypesData?.find(t => t.index === urlIndex)`; the app writes the title-case display name (`?index=Dragon`), data indices are lowercase (`dragon`), so the app's own URL never matched.
2. **Store/read key mismatch** — even when the lowercase index matched, `setShownSubtype('dragon')` was stored while the render compares `shownSubtype === typeGroup.type` (`'Dragon'`), so the group never expanded.
3. **Extra detail not in the original guess**: `scrollIntoView(urlIndex)` also silently no-opped for the lowercase form — group element ids are the title-case display name (`id="Dragon"`) and `getElementById` is case-sensitive, so `getElementById('dragon')` found nothing.
4. **No subtype/monster seeding** — `shownCard`/`shownMonster` were pure state, never derived from the URL.

Data was NOT at fault: lowercase-hyphenated indices are the canonical shape in `public/data/monster-types.json` / `monster-subtypes.json`; the component mis-consumed them. `/2024/monsters/lore` is a `Navigate` redirect to the unified route — single component, no 2024 sibling needed the same fix.

### Fix (`src/components/monsters/MonsterLore.jsx`)

Restructured the cold-load effect to reuse the established grouping/normalization utilities (`normalizeType`, `groupSubtypesByType` from `src/utils/monsterGrouping.js` — both already exported):

- Normalizes `urlIndex` once via `normalizeType`, then **walks the actual rendered group structure** (the same `groupSubtypesByType` call the render uses) matching type → subtype → monster, by data index OR display name (mirrors `findTypeData`'s both-sides pattern).
- Stores the **exact keys the render compares on**: `typeGroup.type` for the group, `subtype.index` for `shownCard`, `monster.index` for `shownMonster` — eliminating the store/read mismatch by construction.
- Subtype links seed the parent group + `shownCard`; monster links seed the parent group + parent subtype (`shownCard`) + `shownMonster`, so any lore entity is deep-linkable (matches `/monsters/search` behavior).
- Scrolls via the shared `scrollIntoView` util (`src/data/utils.js`, 61px navbar offset) targeting the element's real id (display name for groups).
- Guard requires all three datasets loaded before matching (the old code could match with `monsterTypesData` still null); effect re-runs when the last arrives since it's already in the deps.
- Write side unchanged (`showSubtype` still writes the display name) — the read side now accepts both casings, so `?index=Dragon` and `?index=dragon` both resolve; the round-trip failure is gone.
- The vestigial `MONSTER_LORE_FILTER` seeding was preserved as-is (tracked separately in the improvement backlog, out of scope).

`src/components/monsters/MonsterLore.test.jsx`: new `describe('lore deep link (?index=) expansion')` with 6 regression tests on a mini dataset mirroring the real shape (type `dragon` → subtype `drakes` → monsters, plus one monster without subtype): title-case URL expands group + scrolls; lowercase URL expands group + scrolls; subtype index expands group + seeds `shownCard`; monster-without-subtype expands group + stat block; monster-in-subtype expands group + parent subtype + stat block; unknown index stays collapsed. All 6 fail against the old code.

### Verification

- **Repro before fix**: `?index=Dragon` → `#Dragon` class `outer card w-100 ` (no `active`), "Black Dragons" absent from DOM, `scrollY 0`; `?index=dragon` → identical failure; `?index=black-dragons` → nothing expands, subtype element not even in DOM. Bug confirmed exactly as filed.
- **Repro after fix**: `?index=Dragon` → `outer card w-100 active`, "Black Dragons" in DOM, element settled at `rect.top === 61` (exact navbar offset); `?index=dragon` → same; `?index=black-dragons` → group active + subtype `.card.active` + settled at top 61; bonus `?index=adult-black-dragon` → group + subtype + stat block ("Legendary Actions" rendered) at top 61.
- **Adjacent sanity (warm flow)**: clicking Dragon → `?index=Dragon` + expanded; clicking again → URL cleared + collapsed (the URL-keyed effect does not fight manual collapse). 0 console errors.
- **Tests**: `MonsterLore.test.jsx` 26/26; touched-area run (`src/components/monsters/` + `src/components/2024/monsters/` + `monsterGrouping.test.js`) 14 files / 172 tests; full suite 1934/1934; `npm run lint` clean (0 errors, 0 warnings).
- **Hygiene**: localStorage byte-identical to pre-probe snapshot (no keys created/changed — `monsterLoreFilter` pre-existed so the seeding write never fired); `git status --porcelain public/data/` empty.