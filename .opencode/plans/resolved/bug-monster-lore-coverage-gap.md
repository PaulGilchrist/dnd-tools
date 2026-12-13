# bug-monster-lore-coverage-gap

### Summary
The Monster Lore lane silently covers only 476 of the 636 monsters in the consolidated `monsters.json` — 160 monsters (25%), including core bestiary staples (goblin, bugbear, black-pudding, gelatinous-cube, archlich, animated objects, aarakocra) and 12 of 17 Swarm-type monsters, are unreachable in lore: their deep links no-op, and they appear in no group/subtype. The same monsters render fine in Monster Search (which covers all 636), so the app's two views of the bestiary disagree.

### Steps to reproduce
1. Dev server on `http://localhost:5173/dnd-tools/` (run 65, 2026-12-13, commit `3fe0044`).
2. Open `http://localhost:5173/dnd-tools/monsters/lore?index=goblin` → the lane renders 14 groups; NOTHING expands (silent no-op — 0 `.card.active` elements). Same for `?index=bugbear`, `?index=black-pudding`, `?index=gelatinous-cube`, `?index=archlich`, `?index=animated-object-medium`, `?index=swarm-of-quippers` (any of the 160 — see census below).
3. CONTROL (proves the monsters exist app-wide): open `http://localhost:5173/dnd-tools/monsters/search?index=goblin` → the Goblin card expands (`.active`, title "Goblin"). Search renders all 636 cards.
4. Open `http://localhost:5173/dnd-tools/monsters/lore?index=Humanoid` → expand the group → `textContent` contains ZERO occurrences of "goblin" (the group's subtypes are DMG-style NPC taxonomy: Bandits, Berserkers, Cultists, Guards, Knights, Mages, … — no standard MM humanoids).
5. Offline census (deterministic, uses the REAL grouping function — re-run to verify):
   ```
   node --input-type=module -e "
   import { readFileSync } from 'node:fs';
   const { groupSubtypesByType } = await import('./src/utils/monsterGrouping.js');
   const m = JSON.parse(readFileSync('./public/data/monsters.json'));
   const s = JSON.parse(readFileSync('./public/data/monster-subtypes.json'));
   const t = JSON.parse(readFileSync('./public/data/monster-types.json'));
   const groups = groupSubtypesByType(s.monsters || s, m.monsters || m, t.monsterTypes || t.monsters || t);
   const covered = new Set();
   for (const g of groups) {
     for (const st of g.subtypes || []) for (const x of st.monsters || []) covered.add(x.index);
     for (const x of g.monstersWithoutSubtype || []) covered.add(x.index);
   }
   const all = m.monsters || m;
   const missing = all.filter(x => !covered.has(x.index));
   console.log('covered', covered.size, '/', all.length, '— MISSING', missing.length);
   console.log(missing.map(x => x.index).join('\n'));
   "
   ```
   Result at filing: `covered 476 / 636 — MISSING 160`. Missing-by-type includes: humanoid 37, monstrosity 12, beast 20, construct 14, elemental 10, aberration 10, dragon 10, undead 7, fey 6, celestial 6, giant 3, plant 2, fiend 7, ooze 4, Swarm 12.
6. Visible inconsistency detail: `monster-subtypes.json` HAS an "Aarakocra" subtype — but its `monsters` array lists only the two custom Elemental variants (`aarakocra-aeromancer`, `aarakocra-skirmisher`), never the base `aarakocra` entry. `?index=aarakocra` in lore therefore expands the SUBTYPE under the **Elemental** group (parent-type fallback via the variants' `type` field), while the base Aarakocra monster (type `humanoid`, CR 0.25) remains unreachable. Meanwhile the monster-search type filter DOES offer "Swarm" as a first-class option (`MONSTER_TYPE_OPTIONS` in `src/utils/monsterFilterOptions.js`, joined 2026-12-11), yet lore has no Swarm group at all (13 types in `monster-types.json` vs 15 case-insensitive types in `monsters.json` — Ooze appears in lore only via the "Gray Oozes" subtype fallback; Swarm is absent entirely).

### Expected behavior
The lore lane's taxonomy should cover the consolidated bestiary the search lane serves — at minimum every monster whose type exists in the taxonomy vocabulary (the two files drift together: `monsters.json` is the synced 636-entry list; the lore taxonomy was authored against an older/smaller set and has not kept up). Alternatively, if the curated scope is intentional, the lane should say so, and a `?index=` target that exists in the app's own search data should not silently no-op.

### Actual behavior
- 14 lore groups render; 476/636 monsters reachable; 160 silent gaps (census above + live deep-link no-ops for goblin/bugbear/black-pudding/swarm-of-quippers).
- No console errors — the no-ops are silent by the lore lane's dead-index contract, but these indices are NOT dead: they are live monsters in the search lane.
- No existing gate catches this: `scripts/check-data-coverage.mjs` tracks FIELD reachability (registry vs JSON property paths), not ENTITY reachability (monster index vs lore coverage).

### Likely location
DATA — `public/data/monster-types.json` (the per-type `monsters` arrays; 473 refs total) and `public/data/monster-subtypes.json` (79 subtypes; Phase 1 of `groupSubtypesByType` only picks up monsters referenced by subtypes). IMPORTANT ownership note: these two files are **dnd-tools-OWNED, NOT upstream-synced** — they are absent from `MANIFEST` in `scripts/sync-data.mjs` (which syncs `monsters.json` from dnd-campaign-suite). So this is NOT an "upstream data fix — belongs in dnd-campaign-suite": the fix is local data authoring in this repo (the exploration run may not edit `public/data/`, but the owner can). The consuming code is correct given its data: `src/utils/monsterGrouping.js` Phase 2 builds `monstersWithoutSubtype` exclusively from `typeData.monsters`, and `resolveParentType`'s fallback explains the Aarakocra→Elemental placement. Confident (census used the real exported function; consumer grep shows `monster-types.json` is consumed only by `useMonsterTypes` → `MonsterLore.jsx`).

### Suggested fix
1. Data authoring (owner): extend the taxonomy to cover the synced bestiary — add each missing monster's index to its type's `monsters` array in `monster-types.json` (or author subtypes where they belong). The 160-index list from the census script is the work order. Consider a Swarm group (17 monsters) and folding the base `aarakocra` into the existing Aarakocra subtype's `monsters` array.
2. Drift gate (locks the fix): a co-located vitest (the `useMonsterFilter.defaultXpCap.test.js` / `monsterImages.test.js` precedent) asserting every `monsters.json` index appears in the union of `monster-types.json` monsters arrays + `monster-subtypes.json` monsters arrays — fail loudly on the next upstream bestiary growth. Alternatively/additionally extend `scripts/check-data-quality.mjs` with an entity-coverage rule.
3. If the curated-scope reading wins instead: render a notice on the lane ("lore covers the curated taxonomy; N monsters are search-only") and give lore's deep-link handler a not-in-taxonomy notice instead of the silent no-op (the `kuotoa-monitor` typo no-op is an accepted owner verdict for genuinely dead indices — a live search monster is a different class).

### Severity
Data integrity risk — a reference app whose two views of the same dataset disagree by 25% of entities, silently. Not a crash and not user-facing breakage of rendered content (what IS rendered matches the data), but the omission is invisible to users (no notice, no counter) and unguarded by any existing check; the iconic-gap (goblin absent from lore) will read as a defect to any D&D player.

## Resolution

**Outcome: FIXED (local data authoring, 2026-12-13).**

**Supersession note (read first):** an earlier version of this bug was DISPROVED on 2026-12-10 (`53a4cc6`, owner verdict: the curated arrays are the authoritative lore scope, "coverage gaps are not bugs, do not re-file"). Run 65 re-filed the bug on 2026-12-13 (`f22cddf`), and the owner then recorded a NEW decision on 2026-12-13 approving FULL coverage + the drift gate, with an approved exception to edit `public/data/monster-types.json` and `public/data/monster-subtypes.json`. The 2026-12-13 decision supersedes the 2026-12-10 disproof; this file replaces the disproved version at the same path (the old text remains in git history at `53a4cc6`). The disproved file's dead-reference enumeration (6 unique dead strings: `kuotoa-archpriest`, `kuotoa-monitor`, `kuotoa-whip`, `bronze-dragons`, `bullywugs`, `-wisp` — 9 occurrences incl. the kuo-toa subtype) stands as record; those dead refs were left as-is here (out of the approved add-only scope).

The census was re-run independently before any edit (476/636 covered, 160 missing — the authoritative work order) and the bug was reproduced live (`?index=goblin` in lore: 14 groups, 0 `.card.active`; control `?index=goblin` in search: Goblin card expands). The bug file's root-cause diagnosis was correct: the two dnd-tools-OWNED taxonomy files lag the synced bestiary. Three refinements to the original guesses:

1. **Aarakocra placement mechanism**: the bug file attributed the Aarakocra subtype's Elemental-group placement to `resolveParentType`'s first-monster-type FALLBACK; in fact the two custom variants (`aarakocra-aeromancer`, `aarakocra-skirmisher`) ARE listed in the elemental type's `monsters` array, so the placement is the AUTHORITATIVE first-match path (same result, different mechanism). The fold therefore leaves the subtype under Elemental by design — moving it to Humanoid would require removing the variants from the elemental array, outside the approved scope. The misplacement DEFECT (base monster orphaned/unreachable) is fixed: the base `aarakocra` now renders and expands (full stat block) inside the Aarakocra subtype.
2. **Ooze needed a type entry too**: the 4 missing Ooze monsters (black-pudding, blob-of-annihilation, gelatinous-cube, ochre-jelly) had no type entry at all — "its type's monsters array" did not exist. A second new entry was authored (same conventions as Swarm); the census's 636/636 requirement forces it. Side effect: the Gray Oozes subtype's fallback now resolves to the Ooze typeData, so the Ooze group gains its description + book footer (previously empty).
3. **Swarm group lists the 12 gaps, not all 17**: five swarms were already covered by existing MIXED subtypes (dretches/larvae/lemures → Fiend, stirges → Monstrosity, crawling-claws → Undead, each `[base monster, swarm variant]`). Adding all 17 indices to the Swarm type would either double-render those five or displace their subtypes (`resolveParentType` first-match semantics), so the Swarm entry lists the 12 previously-uncovered swarms; all 17 remain reachable in lore.

Also noted (left as-is, pre-existing, out of scope): the aberration type array and the kuo-toa SUBTYPE carry dead `kuotoa-*` references (no matching index — the subtype still renders nothing); the live census indices were inserted beside them (`kuo-toa` is type **humanoid** → Humanoid group; the three variants → Aberration; `kuo-oa-monitor` is the upstream index typo, referenced verbatim — fixing monsters.json itself would be an upstream change).

### Files changed
- `public/data/monster-types.json` — appended `ooze` (page 213) and `swarm` (page 214) type entries (append-at-end follows the fiend precedent; field order `index/name/book/description/monsters/page/trait_modifiers`, book "Monster Manual 2024", sequential page convention, `trait_modifiers: []` per the beast/giant/humanoid/monstrosity pattern); inserted the other 159 missing indices into their type's `monsters` array at sorted position (insert-before-first-greater; existing entries never re-sorted, variants-before-base convention preserved). File round-trips byte-identically through `JSON.stringify(data, null, 2)` (verified pre-edit), so the rewrite is format-exact.
- `public/data/monster-subtypes.json` — Aarakocra subtype `monsters` += `"aarakocra"` (one line; file has `\u` escapes so it was edited surgically, not rewritten).
- `src/utils/monsterLoreCoverage.test.js` — NEW drift gate (3 tests): the sweep asserts every `monsters.json` index is reachable through the REAL `groupSubtypesByType` (non-vacuity guards per the monsterImages.test.js pattern; the failure message is the verbatim missing-index work order), plus placement locks for the aarakocra fold and the Swarm type entry.

### Verification
- **Census** (real `groupSubtypesByType`, post-fix): `covered 636 / 636 — MISSING 0`. Pre-fix gate proof: run against HEAD data the sweep reports 160 missing and both placement locks fail; post-fix all pass.
- **No taxonomy disruption**: subtype→group membership diff (before/after) = NONE moved, no subtypes lost; groups 14 → 15 (+Swarm; Ooze keeps its gray-oozes subtype and gains 4 cards).
- **Live re-verification** (Playwright, fresh isolated partition; dev server run 65): all seven deep links expand the right group + card — `?index=goblin` → Humanoid + Goblin; `bugbear` → Humanoid + Bugbear; `black-pudding`/`gelatinous-cube` → Ooze; `archlich` → Undead; `animated-object-medium` → Construct; `swarm-of-quippers` → Swarm + Swarm of Quippers. Swarm group renders (description, "Monsters without Subtype" heading, 12 cards, book footer). `?index=aarakocra` expands the Aarakocra subtype (Elemental group) which now lists the base Aarakocra; the monster card expands in place with its stat block (AC 12, HP 13, fly 50 ft.). Expanded Humanoid group contains "goblin" (6 occurrences; `#goblin` card present). Adjacent: monster search `?index=goblin` still expands (636 cards); Dragon renders its subtype list; Aberration expands via header click with `?index=` sync; Kuo-toa variants render under Aberration; 0 console errors.
- **Tests/lint**: `npx vitest run src/utils/monsterLoreCoverage.test.js` 3/3 pass; `src/utils/` folder 30 files / 363 tests pass; full suite 2057 pass; `npm run lint` zero errors/warnings; `check-data-coverage` unaccounted=0 stale=0; `check-data-quality` report byte-identical (findings unchanged).
- **Storage hygiene**: verification ran in an isolated context (partition discarded on tab close); the persistent profile's keys were not semantically changed (the lore lane's mount write re-saves `theme` at its existing resolved value; no filter keys touched). `git status --porcelain public/data/` shows changes ONLY in the two approved files.

### Playwright pitfall observed (playbook candidate)
The lore deep-link effect fires one tick AFTER the groups render: a `waitForFunction` on `.outer.card` count passes while `shownSubtype` is still unset, and an immediate `.card.active` read returns EMPTY on a correctly expanding deep link (hit on the first goblin probe). Gate on the expansion state itself (`.main-content .card.active`), not the group census — sibling of the existing "wait on the DOM predicate, not the URL write" recipe. Also: an isolated-context tab created via `browser_tabs` did not reliably hold the `browser_navigate` target for the whole sequence (one mid-sequence navigate landed on the persistent tab); explicitly `select` the tab (or re-check the tab list URLs) before each navigate batch.
