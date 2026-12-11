# bug-upstream-2024-barbarian-duplicate-level3

**UPSTREAM — root cause is bad data in `public/data/2024/classes.json` (synced one-way from dnd-campaign-suite). Upstream data fix — belongs in dnd-campaign-suite.**

### Summary

The 2024 barbarian's `class_levels` array carries TWO entries with `level: 3` and NO entry with `level: 2` (the mislabeled first "level 3" entry is actually the level-2 row — its own features carry `feature.level: 2`). Live impact on `/rules/classes` under 2024: the level selector renders buttons `1,3,3,4,…,20` (no "2"), Danger Sense and Reckless Attack never render at ANY level, the level-3 header stats come from the wrong entry (Rages: 2 instead of 3), clicking the second "3" button dead-ends the selection (panel unmounts, nothing highlighted), and every render of the expanded card logs a React duplicate-key console error.

### Steps to reproduce

1. Serve the app locally (`npm run dev`) and open `http://localhost:5173/dnd-tools/rules/classes` in a fresh browser context.
2. Click the **2024** version button in the navbar (the lane must run under `ruleVersion='2024'`).
3. Expand the **Barbarian** card (click `#barbarian > .card-header`).
4. In the "Level Progression" section, read the "Select Level:" button row.
5. Click the first button labeled **3**, then click the second button labeled **3**.
6. Open the devtools console.

### Expected behavior

- The level selector offers every level 1–20 exactly once (as the other eleven 2024 classes and all twelve 5e classes do — e.g. Wizard 2024 renders `1,2,3,…,20`, verified live as a control).
- A level-2 row exists showing the level-2 features (Danger Sense, Reckless Attack).
- A single level-3 row shows the subclass/Primal Knowledge features with `Rages: 3`.
- Selecting a level keeps it selected; no console errors.

### Actual behavior

- Selector labels (read live): `1,3,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20` — **no "2" button, two "3" buttons**.
- Selecting either "3" highlights BOTH ("3","3") simultaneously (`shownLevel === level.level` matches both buttons).
- Clicking the second "3" after the first: `PlayerClass2024.jsx:18` `showLevel` is a toggle (`if (level === shownLevel)` → reset to 0), so the second click DESELECTS — the features panel unmounts entirely (`.selected-level-features` absent) and NO button is highlighted. The state is recoverable only by clicking a different level.
- At level 3 the header stats render `Rages: 2` — `SelectedLevelView`'s `class_levels.find(l => l.level === shownLevel)` always returns the FIRST level-3 entry (the mislabeled level-2 row, `rages: 2`); the real level-3 row (`rages: 3`, Barbarian Subclass/Primal Knowledge) is unreachable for header stats.
- **Danger Sense and Reckless Attack never render at any level.** `SelectedLevelView`'s feature collector gates on `feature.level === class_levels[i].level`; the mislabeled entry's features carry `feature.level: 2` while the entry says `level: 3` → `2 === 3` fails at every selectable level. Live-verified at levels 1/3/3/4/20: the cumulative feature list jumps from "Level 1: Weapon Mastery:" straight to "Level 3: Barbarian Subclass:" — no Level-2 entries, no Danger Sense, no Reckless Attack feature rows. (The string "Reckless Attack" does appear inside some level-20 feature DESCRIPTION prose — that is not a feature row.)
- Console: `ERROR Encountered two children with the same key, ... 3` fires on EVERY render of the expanded barbarian card (`key={level.level}` in `PlayerClass2024LevelProgression.jsx`'s selector + `key={level.level}` in the level-div map); 8 occurrences observed across a short probe session.

**Offline census (script-derived, not transcribed):** all 12 classes in `2024/classes.json` — only barbarian has dupes/missing (`dupes: [3]`, `missing: [2]`; levels `1,3,3,4,…,20`). All 12 classes in 5e `classes.json` are clean (1–20, no dupes/gaps). Live controls: Wizard 2024 selector = `1..20` (20 buttons); 5e barbarian = 20 `.btn-level` buttons `1..20` with `#level-1..#level-20` divs.

### Likely location

**UPSTREAM DATA (confident):** `dnd-campaign-suite`'s `public/data/2024/classes.json` → barbarian → `class_levels[1]` (the entry with `features: Danger Sense, Reckless Attack`, `rages: 2`) has `"level": 3` and should be `"level": 2`. Internal evidence: (a) its own features carry `feature.level: 2`; (b) the rage progression fits (level 1: rages 2 → this row: 2 → level 4: 3); (c) level 2 is otherwise missing entirely; (d) every other class in both datasets is clean. A book cross-check (2024 PHB barbarian table — Danger Sense/Reckless Attack as level-2 features) belongs to the upstream owner. Synced copy here: `public/data/2024/classes.json` — NEVER hand-edit (one-way sync; `npm run sync-data` would overwrite).

Render-side amplifiers (secondary, NOT the root cause): `src/components/2024/rules/player-classes/PlayerClass2024LevelProgression.jsx` keys both the selector buttons and the level divs on `level.level` (duplicate keys), and `SelectedLevelView`'s `find(l => l.level === shownLevel)` silently takes the first match. A composite key would silence the console error but would NOT fix the missing level-2 row or the dead features — the data fix is the cure. Note: `docs/test-setup-playbook.md` already documents the console-error symptom as a "known quirk" (data-driven) — this bug file routes the full upstream fix loop, which the quirk note never did; the user-visible impact (missing level, unreachable features, dead-end selection) is broader than the console-noise framing.

### Suggested fix

1. **Upstream (the cure):** in dnd-campaign-suite, change barbarian `class_levels[1].level` from `3` to `2` in `public/data/2024/classes.json` (verify against the 2024 PHB table while there; the feature-level metadata already says 2). Commit there → `npm run sync-data` + `sync-data:check` (drift=0) in dnd-tools → commit the synced result here → record the Resolution and move this file to `resolved/` (owner rule: upstream bugs must be fixed, not just filed).
2. **Post-fix verification:** live re-probe the four classes above (selector `1..20`, level-2 row shows Danger Sense/Reckless Attack, level-3 shows `Rages: 3` + Barbarian Subclass/Primal Knowledge, zero duplicate-key console errors on expand). The offline census script (dupes/missing per class over both datasets) is a cheap regression lock; a unit lock on "no duplicate levels in any class_levels" would fit the existing data-quality script conventions.
3. **Optional hardening (separate, non-blocking):** composite keys (`${level.level}-${i}`) in `PlayerClass2024LevelProgression.jsx` + the 5e `LevelSelector.jsx`/`PlayerClassLevels.jsx` would make any future data dupe fail loudly instead of mis-rendering — but this is defense-in-depth only.

### Severity

**Broken feature.** One of twelve 2024 class progression tables is wrong: a playable level is missing from the selector, two real rules features are permanently unreachable in the UI, the one visible level-3 row displays incorrect stats, and a duplicate button creates a select/deselect dead-end. Data-integrity risk is the mechanism, but the user-facing breakage is concrete and reproducible.

## Resolution

**FIXED via the full owner-rule upstream loop (2026-12-11).** The original diagnosis was confirmed exactly as filed — no deviation.

### What was wrong

`../dnd-campaign-suite/public/data/2024/classes.json` → Barbarian → `class_levels[1]` (line 93) carried `"level": 3` while being the level-2 row: its own features (Danger Sense, Reckless Attack) each carry `"level": 2`, and its stats are `rages: 2` / `rage_damage: 2` / `weapon_mastery: 2`. The real level-3 row (`class_levels[2]`, `rages: 3`, Barbarian Subclass / Primal Knowledge) followed immediately after, producing levels `1,3,3,4,…,20` — level 2 missing, level 3 duplicated. Live pre-fix repro confirmed every filed symptom: selector `1,3,3,4,…,20` (no "2", two "3"s), both "3"s highlighting together, `Rages: 2` header, feature list jumping Level 1 → Level 3 (Danger Sense / Reckless Attack unreachable at every level), second-"3" click dead-ending the selection (panel unmounts, nothing highlighted), and React duplicate-key console errors (key `3`) on every expanded render.

### The fix (one line, upstream)

- **File:** `dnd-campaign-suite/public/data/2024/classes.json` (no generator pipeline — direct JSON edit, precedent `bae97572c`).
- **Change:** barbarian `class_levels[1].level` — `"level": 3,` → `"level": 2,` (line 93). Targeted text edit anchored on the Danger Sense block; `git -C ../dnd-campaign-suite diff` shows exactly ONE changed line. (NOT a JSON.parse→stringify round-trip — that reformats irregularly-indented blocks elsewhere in the file into a noisy ~30-line diff.)
- **Sync:** `npm run sync-data` in dnd-tools (`copied=1 unchanged=17 drift=0`) + `npm run sync-data:check` (exit 0, drift=0). Synced `public/data/2024/classes.json` now reads barbarian levels `1,2,3,…,20`; `git status --porcelain public/data/` shows only that one file.

### dnd-tools changes

- `public/data/2024/classes.json` — synced from upstream (never hand-edited).
- `src/utils/classesDataIntegrity.test.js` — NEW regression lock (vitest, `readFileSync`+`JSON.parse` convention per `fieldCoverage.test.js`): (a) no duplicate `level` values in any class's TOP-LEVEL `class_levels` (both datasets), (b) every class covers 1–20 exactly once (census-verified true for all 24 classes post-fix — not vacuously strong), (c) barbarian level-2 entry owns Danger Sense + Reckless Attack at `feature.level: 2` and level-3 `rages: 3`. Scoped to TOP-LEVEL `class_levels` only — the 5e Paladin subclass findings (`Paladin/Ancients`, `Paladin/Vengeance` `3,3,7,15,18` progressions) are separate pre-existing data-quality-script findings, out of scope, untouched. Proven to FAIL pre-fix (3 failing assertions: dupe, coverage, level-2 features) and PASS post-fix (5/5).
- `docs/data-quality-report.md` — regenerated (`npm run check-data-quality`, tracked file): findings 104→103, `duplicate-level` 3→2, the `2024/classes.json — Barbarian` line removed. The two 5e Paladin subclass duplicate-level findings remain (expected, out of scope).

### Verification

- **Live (Playwright, fresh isolated context, 2024 lane):** selector offers `1..20` each exactly once (20 buttons); level-2 row renders with Danger Sense + Reckless Attack (`Rages: 2`); the single level-3 row shows `Rages: 3` + Barbarian Subclass + Primal Knowledge with the full cumulative feature list (Level 1 Rage/Unarmored Defense/Weapon Mastery → Level 2 Danger Sense/Reckless Attack → Level 3 Subclass/Primal Knowledge); level 3 → 2 → 3 clicks all keep exactly one button highlighted (no dead-end); ZERO console errors on expand (pre-fix: duplicate-key errors on every render). Adjacent-class sanity: Wizard 2024 selector `1..20`; 5e barbarian 20 `.btn-level` buttons `1..20` + 20 `#level-N` divs. Probes ran in isolated contexts only (closed = exact partition discard); persistent profile untouched.
- **Tests:** `npx vitest run src/utils/classesDataIntegrity.test.js` → 5/5 pass (proven failing pre-fix); `npx vitest run src/utils/` → 20 files / 391 tests pass. `npm run lint` → zero errors, zero warnings.
- **Data quality:** `node scripts/check-data-quality.mjs --stdout` → the `2024/classes.json — Barbarian: level 3 appears 2 times` finding is GONE (duplicate-level 3→2; remaining two are the out-of-scope 5e paladin subclass findings).

### Git bookkeeping (handled by the primary agent)

- `../dnd-campaign-suite`: one-line working-tree change to `public/data/2024/classes.json` — commit there.
- `dnd-tools`: synced `public/data/2024/classes.json` + new `src/utils/classesDataIntegrity.test.js` + regenerated `docs/data-quality-report.md` + this bug file's move to `resolved/` (deletion of the old path + addition of the new one) — commit here. Nothing was staged or committed by the fix run.
