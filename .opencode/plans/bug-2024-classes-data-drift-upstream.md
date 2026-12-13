# bug: 2024 classes level fixes committed directly in dnd-tools — upstream dnd-campaign-suite never received them (sync drift=1)

### Summary
Commit `55d23b2` ("Test Bug Fixes", 2026-12-13) applied two 2024 class-level data corrections directly to this repo's `public/data/2024/classes.json`, but the authoritative upstream source (`../dnd-campaign-suite`) still carries the old, wrong levels — `npm run sync-data:check` reports **drift=1** on that file. The next `npm run sync-data` will silently REVERT the fixes here and break the regression locks the same commit added.

### Steps to reproduce
1. From a clean checkout of dnd-tools at `55d23b2` or later:
   `npm run sync-data:check`
2. Observe the summary line: `copied=0 unchanged=17 missing=0 drift=1` with `DRIFT    2024/classes.json` and `data is out of sync with dnd-campaign-suite`.
3. Diff the two copies to see the four differing lines:
   `diff ../dnd-campaign-suite/public/data/2024/classes.json public/data/2024/classes.json`
   - line ~4616: 2024 **Fighter** "Ability Score Improvement" — upstream `"level": 5`, here `"level": 4`
   - lines ~6109/6126/6141: 2024 **Monk** "Heightened Flurry of Blows" / "Heightened Patient Defense" / "Heightened Step of the Wind" — upstream `"level": 2`, here `"level": 10`
4. `git show 55d23b2 -- public/data/2024/classes.json` shows the fix landed HERE without a paired upstream commit; `git -C ../dnd-campaign-suite log --oneline -5` shows no matching change (upstream HEAD `db5e12050` still has 5/2/2/2).

### Expected behavior
Per the one-way sync contract (playbook: data fixes go upstream first — edit dnd-campaign-suite, commit there, `npm run sync-data` + `sync-data:check` drift=0 here, commit the synced result), `sync-data:check` should report drift=0. The dnd-tools values (4 and 10) are the CORRECT 2024-rules levels — the fix direction is upstream catching up, not dnd-tools reverting.

### Actual behavior
`2024/classes.json` is in permanent drift: upstream is stale (levels 5 and 2 — the exact values `55d23b2`'s own comments and `src/utils/classesDataIntegrity.test.js` label as defects: "mislabeled level 5", "mislabeled level 2"). Consequences if untouched:
- The next `npm run sync-data` overwrites the corrected file with the stale upstream copy → the 2024 Fighter's first ASI renders under level 5 and the Monk Heightened trio under level 2 again (live-verified CORRECT at 4/10 on the dev server this run: fighter level-4 panel section carries the ASI, monk level-10 cumulative panel carries all three Heightened features and none under level 2).
- `src/utils/classesDataIntegrity.test.js`'s two new regression locks (fighter level-4 ASI, monk level-10 trio) will FAIL after that sync, which is the only early-warning signal.

### Likely location
**Upstream data fix — belongs in dnd-campaign-suite**: `dnd-campaign-suite/public/data/2024/classes.json` (the four `level` values). The dnd-tools side is correct; nothing to change in this repo's data file by hand (hand-editing here is forbidden and would be overwritten anyway). Confident — verified by direct diff of both copies plus `sync-data:check`.

### Suggested fix
Close the loop per the owner rule (playbook, 2026-12-11 — commits in `../dnd-campaign-suite` are approved for all runs):
1. In `../dnd-campaign-suite`, edit `public/data/2024/classes.json`: Fighter ASI `"level": 5` → `4` (~line 4616) and the Monk Heightened trio `"level": 2` → `10` (~lines 6109, 6126, 6141) — make the file byte-identical to the dnd-tools copy (`cp` or targeted edit, then `diff` to confirm zero output).
2. Commit upstream.
3. Here: `npm run sync-data` (should be a no-op copy) + `npm run sync-data:check` (expect `drift=0`), then `npm test` to confirm the two integrity locks pass.
4. Record the Resolution in this file and move it to `.opencode/plans/resolved/`.
No dnd-tools source change is needed — this is purely a missed upstream step in the `55d23b2` fix flow.

### Severity
**Data integrity risk.** The app currently renders the correct data, but the authoritative source disagrees with the shipped copy: any future sync silently regresses user-visible content (wrong feature levels on two 2024 classes) and only a test failure would flag it. Left unfixed, the repo violates its own one-way-sync invariant on every run.
