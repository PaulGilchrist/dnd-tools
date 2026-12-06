# Plan 02 — One-way Data Sync from dnd-campaign-suite

**Goal:** Keep dnd-tools' `public/data` in sync with the **authoritative** `dnd-campaign-suite/public/data`, for the shared files only, via an explicit-manifest script.

**Decision:** *Script + explicit manifest.* Sync the **24 shared files** (17 × 5e + 7 × 2024). dnd-tools-only files are left untouched; campaign-suite-only files are ignored.

---

## Current state (divergence)

Both projects keep D&D reference JSON under `public/data/`. Several shared files differ (size/date), and each side has files the other lacks.

**Shared (in both) — SYNC these (24):**

*5e (17):*
`ability-scores.json`, `actions.json`, `alignments.json`, `classes.json`, `conditions.json`, `equipment.json`, `feats.json`, `fighting-styles.json`, `languages.json`, `magic-items.json`, `monsters.json`, `npc-names.json`, `passive-skills.json`, `races.json`, `resistances-immunities.json`, `spells.json`, `wild-magic-surge.json`

*2024 (7):*
`2024/backgrounds.json`, `2024/classes.json`, `2024/feats.json`, `2024/maneuvers.json`, `2024/races.json`, `2024/spells.json`, `2024/weapon-mastery.json`

**dnd-tools only — DO NOT touch:**
`environments.json`, `locations.json`, `monster-subtypes.json`, `monster-types.json`, `names.json`, `rules.json`, `weapon-properties.json`

**campaign-suite only — IGNORE (out of scope per decision):**
`guild-names.json`, `npc-generator-traits.json`, `rules-validation.json`, `settlement-descriptions.json`, `settlement-names.json`, `settlement-rumors.json`, `shop-names.json`, `homebrew/`

> Observed drift examples (campaign-suite is newer/authoritative): `spells.json` 527KB vs 544KB, `monsters.json` 3.18MB vs 3.21MB, `classes.json`, `races.json`, `equipment.json`, `feats.json` all differ.

---

## Work

### Create `scripts/sync-data.mjs` (Node ESM — project is `"type": "module"`)
- [ ] **Manifest:** an explicit array of the 24 relative paths above (single source of truth; keep in sync with this doc).
- [ ] **Paths:**
  - Source root configurable via `--source <dir>` or env `CAMPAIGN_SUITE_DATA`; default to the sibling checkout `../dnd-campaign-suite/public/data`.
  - Dest root: `./public/data` (resolve relative to repo root).
- [ ] **Copy behavior:** for each manifest entry, if the source file exists, copy it to dest (create `2024/` as needed). If source is missing, print a warning and continue. Ignore `.DS_Store`.
- [ ] **Modes:**
  - default — copy and report `copied / unchanged / missing`.
  - `--dry-run` — list what *would* change without writing.
  - `--check` — compare (size + SHA-256) and report drift; **exit code 1** if any drift or missing source (CI-friendly). No writes.
- [ ] **Output:** concise summary line per file + a final tally.

### Wire up npm scripts (`package.json`)
- [ ] `"sync-data": "node scripts/sync-data.mjs"`
- [ ] `"sync-data:check": "node scripts/sync-data.mjs --check"`

### Document
- [ ] Header comment in the script listing the manifest + that campaign-suite is authoritative.
- [ ] Short section in `README.md` (or `docs/`) explaining when to run it (after pulling campaign-suite changes) and the `--check` mode.

### Optional (recommend, do not auto-run in build)
- [ ] CI / pre-release step running `npm run sync-data:check` to **warn** on drift. Do **not** auto-copy during `npm run build` (avoids surprises); syncing stays an explicit action.

---

## Acceptance criteria
- [ ] `npm run sync-data` copies the 24 shared files from campaign-suite; `git status`/`git diff` reflects the updates.
- [ ] dnd-tools-only files are byte-for-byte unchanged.
- [ ] `npm run sync-data:check` reports "in sync" (exit 0) when matched, and lists drift + exits 1 when out of sync.
- [ ] Missing source directory is handled gracefully (clear message, non-zero exit for `--check`).
- [ ] After syncing, `npm run test:run` passes (data consumers/adapters still work).

## Risks / open questions
- **Path portability:** campaign-suite lives at a different absolute path per machine → keep `--source`/env configurable; don't hardcode an absolute path.
- **Schema expectations:** dnd-tools adapters (`monsterAdapters.js`, `spellAdapters.js`, `magicItemAdapters.js`) and hooks consume these files. After a sync, run tests to confirm nothing breaks; if campaign-suite changed a schema, adapters may need updates (flag, don't silently break).
- **Large files:** `monsters.json` (~3.2MB) and `spells.json` copy fine; `--check` hashing is cheap enough.
- **Manifest drift:** if campaign-suite adds a new shared file, the manifest must be updated — note this in the script header.

## Testing notes
- Manual: point `--source` at the local campaign-suite checkout, run `--dry-run`, then `sync-data`, then `git diff` to review.
- Optional unit test (vitest): run the script against small fixture dirs (in-sync, drifted, missing-source) and assert copy/report/exit-code behavior.