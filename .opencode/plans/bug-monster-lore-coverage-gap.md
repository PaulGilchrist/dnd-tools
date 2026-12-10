# bug-monster-lore-coverage-gap

### Summary
The monster-lore lane can only render monsters listed in the curated `monsters` arrays of `monster-types.json` / `monster-subtypes.json` — and those arrays omit **160 of 636 monsters (25.2%)** while also carrying **6 dead index references** (typos/plurals/malformed) that never resolve. Omitted monsters are invisible in lore browsing AND their `?index=` deep links are silent no-ops.

### Steps to reproduce
1. With any rule version, go to `http://localhost:5173/dnd-tools/monsters/lore` (production: `https://paulgilchrist.github.io/dnd-tools/monsters/lore`).
2. Observe the 14 type groups; expand any group (accordion — one at a time) and browse the subtype/monster lists.
3. Deep-link `http://localhost:5173/dnd-tools/monsters/lore?index=drow` (Drow EXISTS in `public/data/monsters.json`, type `humanoid`, but is listed in NO type-array and NO subtype `monsters` array).
4. Control: `http://localhost:5173/dnd-tools/monsters/lore?index=dragon` expands the Dragon group normally.

Offline verification (data-only, no app needed):
```
reachable = union(typeData.monsters for monster-types.json, subtype.monsters for monster-subtypes.json, resolved against monsters.json indices)
len(reachable) = 476 of 636  -> 160 unreachable
```

### Expected behavior
Every monster in the consolidated 636-monster roster (`public/data/monsters.json`) is reachable in the lore lane — either inside its type group or via a subtype — and `?index=<monster>` deep links resolve (expand + scroll) for every monster the monster-search lane can find.

### Actual behavior
- **160 monsters (25.2%) are unreachable**: no type group lists them and no subtype contains them. They never render in any group (the lane's render set = `typeData.monsters` + `subtype.monsters`, per `groupSubtypesByType` in `src/utils/monsterGrouping.js`). Notable omissions: `aarakocra` (the monster itself — only its two member monsters `aarakocra-aeromancer`/`aarakocra-skirmisher` are listed), `acolyte`, `archlich`, `cthulhu`, `black-pudding`, `bugbear`, `bugbear-chief`, `centaur`, `cyclops`, `demogorgon`, `drow`, plus most Ooze/Swarm-typed monsters.
- `?index=drow` renders a **silent no-op**: no group expands, no card activates, no notice (verified live 2026-12-10; consistent with the lane's garbage-index contract, so the app code behaves as designed — the data is what's missing). Control `?index=dragon` expands correctly.
- **6 dead index references** in the curated arrays (silently dropped by `.filter(m => m)` in `groupSubtypesByType`):
  - `monster-types.json`: `kuotoa-archpriest`, `kuotoa-monitor`, `kuotoa-whip` (aberration array — missing hyphen; real monsters are `kuo-toa-archpriest`, `kuo-toa-whip`, `kuo-oa-monitor`), `bronze-dragons` (dragon array — plural; no such monster exists, only `adult/ancient/young-bronze-dragon` + `bronze-dragon-wyrmling`), `bulliwugs` (fey array — plural; real index `bullywug`), `-wisp` (undead array — leading hyphen; real index `wisp`).
  - `monster-subtypes.json`: the kuo-toa subtype lists the same three `kuotoa-*` typos, so `kuo-toa-archpriest` / `kuo-toa-whip` / `kuo-oa-monitor` are unreachable through the subtype path too.
  - Consequence: `bullywug`, `wisp`, `kuo-toa-archpriest`, `kuo-toa-whip`, `kuo-oa-monitor` are unreachable even though the arrays TRIED to list them (typo'd references instead).
- Related data quirk (same upstream file): `monsters.json`'s own index `kuo-oa-monitor` is hyphenation-inconsistent with its `kuo-toa-*` siblings — likely the source of the `kuotoa-*` drift in the arrays.

### Likely location
**Upstream data fix — belongs in dnd-campaign-suite** (the JSON is synced one-way; patching `public/data/` here would be overwritten by the next `npm run sync-data`). Defective files upstream: `monster-types.json` (4 dead entries + incomplete `monsters` arrays) and `monster-subtypes.json` (3 dead entries); the hyphenation inconsistency in `monsters.json` (`kuo-oa-monitor`) should be normalized there too. The dnd-tools app code is NOT defective: `src/utils/monsterGrouping.js` (`groupSubtypesByType`, `resolveParentType`) renders exactly what the arrays list, and the silent deep-link no-op matches the lane's documented garbage-index contract. (Confident — grouping logic read directly, coverage computed offline against the data, deep-link behavior verified live.)

### Suggested fix
Two directions, upstream's call:
1. **Complete the arrays** (data-only): add the 160 missing monster indices to their authoritative type arrays (the monsters' own `type` field suggests placement, but note the field is dirty — 31 distinct strings including case variants `Humanoid`/`humanoid`, `humanoid (any race)`, `Swarm`, `swarm of Tiny beasts`; normalize casing first) and repair the 6 dead indices (`kuotoa-*` → `kuo-toa-archpriest`/`kuo-toa-whip`/`kuo-oa-monitor`, `bronze-dragons` → decide intended member or drop, `bulliwugs` → `bullywug`, `-wisp` → `wisp`).
2. **App-side fallback** (dnd-tools, if upstream prefers): extend `groupSubtypesByType` Phase 2 to also sweep `monsters.json` by normalized own-type field for monsters not covered by any array — but the dirty type vocabulary makes (1) cleaner. Either way, a data-quality check script (like `scripts/check-data-*.mjs`) asserting "every monsters.json index appears in exactly one type array OR one subtype" would have caught both defect classes; worth proposing upstream.

### Severity
**Data integrity risk.** 25% of the monster roster is silently absent from a reference lane (users comparing lore vs. monster-search will find monsters that "don't exist" in lore), 6 dead references rot the curated arrays further, and deep links to omitted monsters fail silently with no feedback distinguishing "bad index" from "data gap". Not a crash, and the app code honors its contract — hence data integrity rather than broken feature.