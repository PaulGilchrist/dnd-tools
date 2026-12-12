# bug-upstream-wild-magic-surge-duration-typo

### Summary
The Wild Magic Surge table's row `77-80` carries `duration: "1 hours"` — ungrammatical (and inconsistent with every other row's duration vocabulary), while the same row's own effect text says "poisoned for **1d4** hours", strongly suggesting the duration value is a truncation of `"1d4 hours"`.

### Steps to reproduce
1. With the dev server running (`http://localhost:5173`), open `http://localhost:5173/dnd-tools/rules/wild-magic-surge` (either rule version — the lane renders the same 5e table under both).
2. In the Surge Table, find the row whose d100 range is `77-80`.
3. Read the Duration column for that row.

### Expected behavior
The Duration cell should read a grammatical, consistent value — most plausibly `"1d4 hours"`, matching the row's own effect text ("Random creature within 60 ft is poisoned for 1d4 hours.") and the table's existing duration vocabulary (`1 minute`, `1 hour`, `start of your next turn`, …).

### Actual behavior
The Duration cell renders **"1 hours"**. Live-verified (run 39, 2026-12-12): the DOM row reads `77-80 | 1 hours | Random creature within 60 ft is poisoned for 1d4 hours.` — the app renders the data faithfully; the defect is in the data itself. Also visible in the real-PDF print audit (`.playwright-mcp/wild-magic-surge-5e-cold.pdf`, row 77-80).

### Likely location
**UPSTREAM DATA — belongs in dnd-campaign-suite** (confident). The value lives at `public/data/wild-magic-surge.json` line 99: `"duration": "1 hours"` (row `77-80`). `public/data/` is synced one-way from dnd-campaign-suite via `npm run sync-data`, so patching here would be overwritten. The dnd-tools renderer (`WildMagicSurge.jsx` / TableInfo) is correct — it prints the field verbatim. Census note: this is the ONLY `"1 hours"` hit in the whole synced corpus (grep over `public/data/`); the 2024 sorcerer surge table nested in `2024/classes.json` is unaffected.

### Suggested fix
Per the standing owner rule (fix at source, never leave unresolved): edit `public/data/wild-magic-surge.json` in dnd-campaign-suite — change the `77-80` row's `duration` from `"1 hours"` to `"1d4 hours"` (cross-check against the authoritative table in dnd-campaign-suite's own rendering; the row's effect text is the internal evidence for `1d4`). Then commit upstream, run `npm run sync-data` + `sync-data:check` (drift=0) here, commit the synced result, and move this file to `resolved/` in the same run. No dnd-tools code change is needed.

### Severity
Minor UX issue — user-facing reference text on a rules lane is grammatically wrong and internally contradicts its own row; no feature or data pipeline is broken.

## Resolution

**FIXED via the full owner-rule upstream loop (2026-12-12).** The original diagnosis was confirmed exactly as filed — no deviation.

### What was wrong

`../dnd-campaign-suite/public/data/wild-magic-surge.json` → row `77-80` (line 99) carried `"duration": "1 hours"` — ungrammatical and contradicted by the row's own effect text ("Random creature within 60 ft is poisoned for **1d4** hours."). Live pre-fix repro (Playwright, fresh isolated context, cold 5e load): DOM row `77-80 | 1 hours | Random creature within 60 ft is poisoned for 1d4 hours.`; 25 rows, headers d100/Duration/Effect, 0 console errors — the renderer prints the field verbatim; the defect is 100% data. Offline census of ALL 25 upstream durations: `1 minute` ×14, `end of your current turn` ×5, `1 hour` ×2 (rows 57-60, 65-68 — singular is correct), `end of your next turn` ×2, `start of your next turn` ×1, `1 hours` ×1 (row 77-80 — the ONLY defect-class entry). Zero other `"1 hours"` hits anywhere in either repo's `public/data/`. The 2024 sorcerer `wild_magic_surge_table` nested in `2024/classes.json` is unaffected — it uses `min`/`max`/`effect` (Roll/Effect shape, NO duration field).

### The fix (one line, upstream)

- **File:** `dnd-campaign-suite/public/data/wild-magic-surge.json` (no generator pipeline — direct JSON edit, precedent `bae97572c`).
- **Change:** row `77-80` `duration` — `"duration": "1 hours",` → `"duration": "1d4 hours",` (line 99). Targeted text edit anchored on the row's `range` line; `git -C ../dnd-campaign-suite diff` shows exactly ONE changed line. (NOT a JSON.parse→stringify round-trip — barbarian precedent `c8f8d38a9` discipline.)
- **Sync:** `npm run sync-data` in dnd-tools (`copied=1 unchanged=17 missing=0 drift=0`) + `npm run sync-data:check` (exit 0, `copied=0 unchanged=18 drift=0`). Synced `public/data/wild-magic-surge.json` now reads `"duration": "1d4 hours"` for row 77-80; `git status --porcelain public/data/` shows only that one file.

### dnd-tools changes

- `public/data/wild-magic-surge.json` — synced from upstream (never hand-edited).
- `src/utils/wildMagicSurgeDataIntegrity.test.js` — NEW regression lock (vitest, `readFileSync`+`JSON.parse` convention per `classesDataIntegrity.test.js`, 2×`..` DATA_ROOT from `src/utils/`): (a) census — 25 rows, each with string `range`/`duration`/`effect` (non-vacuity guard), (b) row `77-80` duration is exactly `"1d4 hours"` AND its effect text contains `"1d4 hours"` (internal-consistency lock), (c) no row duration matches the bare-integer-plural defect class `/^\d+ hours$/` (anchored whole-value — `"1d4 hours"` and singular `"1 hour"` both verified NOT to match). Proven to FAIL pre-fix by assertion-logic check against the old value (`"1 hours"` ≠ `"1d4 hours"` → (b) fails; regex matches `"1 hours"` → (c) offenders non-empty → fails).
- `docs/data-quality-report.md` — NOT churned (verified: `git status --porcelain docs/` clean after `npm run check-data-quality`; the script has no duration rule, so the report is deterministic w.r.t. this fix — as predicted in the task brief).

### Verification

- **Live re-run (Playwright, fresh isolated context, FULL document load so the in-memory data cache refetched):** Duration cell for row 77-80 reads **"1d4 hours"** exactly; table still renders 25 rows (`01-04`…`97-100`) with headers d100/Duration/Effect; neighboring rows unchanged (73-76 → `end of your current turn`, 81-84 → `1 minute`; singular `1 hour` rows 57-60/65-68 intact); ZERO console errors AND zero warnings. Storage: isolated context carried `[theme]` only (the guaranteed mount-write), `ruleVersion` absent — cold-boot clean; both isolated tabs closed = exact partition discard; persistent profile untouched.
- **Tests:** `npx vitest run src/utils/wildMagicSurgeDataIntegrity.test.js` → 3/3 pass; `npx vitest run src/utils/` → 22 files / 400 tests pass. `npm run lint` → zero errors, zero warnings.
- **Data quality:** `npm run check-data-quality` → report unchanged (no duration rule exists; nothing to churn).

### Git bookkeeping (handled by the primary agent)

- `../dnd-campaign-suite`: one-line working-tree change to `public/data/wild-magic-surge.json` — commit there. Suggested message (matches `c8f8d38a9`'s style): `fix(data): correct wild-magic-surge row 77-80 duration in wild-magic-surge.json — "1 hours" → "1d4 hours" (matches the row's own effect text)`.
- `dnd-tools`: synced `public/data/wild-magic-surge.json` + new `src/utils/wildMagicSurgeDataIntegrity.test.js` + this bug file's move to `resolved/` (deletion of the old path + addition of the new one) — commit here. Nothing was staged or committed by the fix run.