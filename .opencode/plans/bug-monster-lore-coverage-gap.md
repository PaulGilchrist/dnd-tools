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

## Resolution

**Outcome: UPSTREAM — fix belongs in dnd-campaign-suite.** Independently re-verified 2026-12-12 (live repro + offline recomputation + code-contract read); no dnd-tools source, test, or data files changed. The original diagnosis is CONFIRMED in every material particular, with one transcription correction and two additional findings.

### Verification performed

1. **Live repro** (Playwright, fresh isolated-context tab at 1280×720, clean storage partition — the lore lane writes no filter keys; only `theme` from ThemeProvider appeared, deleted at cleanup):
   - `http://localhost:5173/dnd-tools/monsters/lore?index=drow` → all 14 type groups render, but the deep link is a **silent no-op**: 0 `.card.active`, 0 expanded `.inner-list`, no `#drow` element, zero notices, `scrollY 0`.
   - Control `?index=dragon` → `#Dragon` carries `outer card w-100 active`, 18 inner-lists render — the deep-link mechanism works for monsters the curated arrays list.
   - `?index=bullywug` → also a silent no-op, proving the typo'd `bullywugs` entry hides the monster the array TRIED to list.
2. **Offline recomputation** (node against `public/data/` JSON, scan restricted to `monsters[]` arrays per the playbook's dead-ref mechanics — subtype entries' own `index` fields are display-name slugs, not refs):
   - `monsters.json`: 636 entries, 636 unique indices.
   - **Reachable: 476 of 636 → 160 unreachable (25.2%)** — matches the bug file exactly (476 + 160 = 636 ✓).
   - **Dead refs: 9 occurrences across 6 unique strings**, all in `monsters[]` arrays (699 total refs scanned):
     - `monster-types.json`: `kuotoa-archpriest`, `kuotoa-monitor`, `kuotoa-whip` (Aberration array); `bronze-dragons` (Dragon array); `bullywugs` (Fey array, line 324); `-wisp` (Undead array).
     - `monster-subtypes.json`: the same three `kuotoa-*` typos in the Kuo-toa subtype's `monsters` array.
   - All intended replacements exist in `monsters.json` and are ALL currently unreachable: `kuo-toa-archpriest`, `kuo-toa-whip`, `kuo-oa-monitor`, `bullywug`, `wisp`, `drow` (type `humanoid`), plus `aarakocra` (the monster itself — only `aarakocra-aeromancer`/`aarakocra-skirmisher` are subtype-listed, exactly as filed).
   - `monsters.json` carries **31 distinct `type` strings** (case variants, `humanoid (any race)`, `Swarm`, `swarm of Tiny beasts`, `humanoid (thri-kreen)`) — the dirty-vocabulary claim stands.
3. **App-code contract** (`src/utils/monsterGrouping.js`): `getMonstersForSubtype` (lines 14–16) and Phase 2 (lines 127–130, 136–138) silently drop unresolved refs via `.filter(m => m)`; Phase 1 (lines 90–92) skips any subtype resolving to zero monsters. The render set is exactly the curated arrays — the app honors its contract; nothing to fix here.

### Corrections/additions to the original filing

- **The Fey dead ref is `bullywugs`, not `bulliwugs`** — `monster-types.json:324` contains the string `bullywugs` (correct plural spelling of `bullywug`, but no monster with that index exists). The bug file's "Actual behavior" section (and the playbook's dead-ref pitfall) transcribed it as `bulliwugs`; the data string is authoritative. Replacement: `bullywugs` → `bullywug`.
- **The base `kuo-toa` monster is ALSO unreachable** — it exists in `monsters.json` but appears in no array. The entire kuo-toa family is unreachable: base monster unlisted, three members listed only via dead typos.
- **The Kuo-toa subtype renders NOTHING at all** — its `monsters` array is 100% dead refs (`kuotoa-archpriest`/`kuotoa-monitor`/`kuotoa-whip`), so `groupSubtypesByType` Phase 1 skips it entirely (zero resolved monsters → `return`); the subtype card never renders and `resolveParentType` never sees it. Dead refs can hide a whole subtype, not just individual monsters.
- **`bronze-dragons` (Dragon type array) is redundant, not load-bearing** — all four real bronze-dragon indices (`adult-bronze-dragon`, `ancient-bronze-dragon`, `young-bronze-dragon`, `bronze-dragon-wyrmling`) are ALREADY reachable via the Dragon type array and the Bronze Dragons subtype. Upstream decision: drop the dead entry, or replace it with a specific intended member; dropping is semantically safe since nothing is lost.

### Upstream fix list (dnd-campaign-suite)

Defective files: `monster-types.json` + `monster-subtypes.json` (+ a normalization candidate in `monsters.json`).

1. **Repair the 6 dead indices** (both files where applicable):
   - `kuotoa-archpriest` → `kuo-toa-archpriest` (monster-types.json Aberration array AND monster-subtypes.json Kuo-toa subtype)
   - `kuotoa-whip` → `kuo-toa-whip` (same two locations)
   - `kuotoa-monitor` → `kuo-oa-monitor` (same two locations — note the target keeps the odd hyphenation below)
   - `bullywugs` → `bullywug` (monster-types.json Fey array, line 324)
   - `-wisp` → `wisp` (monster-types.json Undead array)
   - `bronze-dragons` → drop (all intended members already covered) or replace with the intended specific member — upstream's call
2. **Complete the 160 missing `monsters` arrays** — add each unreachable monster to its authoritative type array. The monsters' own `type` field suggests placement, but normalize the 31-string dirty vocabulary first (case variants like `Aberration`/`aberration`, `humanoid (any race)`, `Swarm`, `swarm of Tiny beasts`, `humanoid (thri-kreen)`).
3. **Normalization candidate in `monsters.json`**: the index `kuo-oa-monitor` is hyphenation-inconsistent with its siblings (`kuo-toa`, `kuo-toa-archpriest`, `kuo-toa-whip` — the "t" is missing between "oa" and "monitor"); this inconsistency is the likely source of the `kuotoa-*` drift in the arrays. Normalizing it to `kuo-toa-monitor` upstream would prevent recurrence — but any rename must be applied consistently with the array fixes above.
4. **Worth proposing upstream**: a data-quality check script (like `scripts/check-data-*.mjs`) asserting "every `monsters.json` index appears in exactly one type array OR one subtype, and every array reference resolves" would have caught both defect classes at sync time.

### How verified

Repro steps re-run live (drow no-op reproduced, dragon control expands, bullywug no-op confirms the typo consequence); coverage numbers recomputed offline against the JSON (476/636 reachable, 160 unreachable, 9 dead occurrences / 6 unique strings); `src/utils/monsterGrouping.js` read to confirm the app-side contract. `git status --porcelain public/data/` clean — no data touched. No tests/lint run (no code changed). Bug file stays in `.opencode/plans/` pending the upstream sync; re-verification recipe is priority-target #1 in `docs/app-exploration.md` (expect 636/636 reachable, 0 dead indices, and `?index=drow` expanding + landing after the sync).