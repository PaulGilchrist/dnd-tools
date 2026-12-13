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