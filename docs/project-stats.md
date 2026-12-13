# Project Statistics

> Auto-generated on Sun, Dec 13, 2026 (UTC) — deterministic project-stats scan.

## Summary

| Metric | Production | Test | Total |
|---|---|---|---|
| Source files | 214 | 253 | 467 |
| Source lines | 19,473 | 36,291 | 55,764 |

| Test-to-code ratio | Value |
|---|---|
| Test files / production files | 118.2% |
| Test lines / production lines | 186.4% |

## Language Breakdown

Code files only (JSON excluded). `.jsx`/`.tsx` grouped into their parent language.

| Language | Files | Lines |
|---|---|---|
| JavaScript | 465 | 55,300 |
| Python | 2 | 464 |
| **Total** | **467** | **55,764** |

## JSON

| Category | Files | Lines |
|---|---|---|
| Config JSON (all .json except public/data) | 4 | 6,526 |
| Data JSON (public/data/**) | 29 | 152,670 |

Data JSON: **29** files, avg **5,264** lines/file, median **205** lines/file.

### Data JSON size distribution

| Bucket (lines/file) | Files |
|---|---|
| <20 | 8 |
| 20-100 | 4 |
| 100-500 | 4 |
| 500+ | 13 |

### Data JSON by subfolder under `public/data`

| Subfolder | Files | Lines |
|---|---|---|
| public/data/ | 22 | 119,188 |
| public/data/2024 | 7 | 33,482 |

## File Size Distribution (src/ production code)

Non-test source files under `src/`: **209** files, avg **90** lines/file, median **67** lines/file.

| Bucket (lines/file) | Files |
|---|---|
| <50 | 77 |
| 50-200 | 112 |
| 200-500 | 20 |
| 500+ | 0 |

## Largest Production Files (Top 10)

From `src/` and subfolders, excluding JSON and test files.

| # | File | Lines |
|---|---|---|
| 1 | `src/components/magic-items/MagicItems.jsx` | 299 |
| 2 | `src/components/equipment-items/EquipmentCategoryDetails.jsx` | 294 |
| 3 | `src/components/dice-roller/diceScene.js` | 288 |
| 4 | `src/components/spells/Spells.jsx` | 285 |
| 5 | `src/components/equipment-items/EquipmentItems.jsx` | 277 |
| 6 | `src/components/rules/Feats.jsx` | 270 |
| 7 | `src/components/common/MonsterCard.jsx` | 258 |
| 8 | `src/utils/spellUtils.js` | 257 |
| 9 | `src/hooks/useSearchIndex.js` | 246 |
| 10 | `src/components/common/MagicItemSections.jsx` | 234 |

## Largest Test Files (Top 10)

All test source files (repo-wide), excluding JSON.

| # | File | Lines |
|---|---|---|
| 1 | `src/components/spells/Spells.test.jsx` | 1,337 |
| 2 | `src/components/equipment-items/EquipmentItems.test.jsx` | 855 |
| 3 | `src/hooks/useSearchIndex.test.js` | 630 |
| 4 | `src/components/common/MonsterCard.test.jsx` | 572 |
| 5 | `src/components/magic-items/MagicItems.test.jsx` | 562 |
| 6 | `src/components/equipment-items/EquipmentItem.test.jsx` | 517 |
| 7 | `src/context/RuleVersionContext.test.jsx` | 452 |
| 8 | `src/components/rules/player-classes/PlayerClasses.urlSync.test.jsx` | 418 |
| 9 | `src/components/rules/Feats.test.jsx` | 396 |
| 10 | `src/components/2024/rules/player-classes/PlayerClass2024Majors.test.jsx` | 361 |

## Largest Data JSON Files (Top 10)

| # | File | Lines |
|---|---|---|
| 1 | `public/data/monsters.json` | 75,533 |
| 2 | `public/data/2024/spells.json` | 14,960 |
| 3 | `public/data/classes.json` | 13,946 |
| 4 | `public/data/2024/classes.json` | 13,603 |
| 5 | `public/data/spells.json` | 11,167 |
| 6 | `public/data/magic-items.json` | 8,799 |
| 7 | `public/data/equipment.json` | 5,101 |
| 8 | `public/data/2024/feats.json` | 3,554 |
| 9 | `public/data/monster-subtypes.json` | 1,232 |
| 10 | `public/data/races.json` | 1,114 |

## Code Health

| Signal | Count |
|---|---|
| TODO | 0 |
| FIXME | 0 |
| HACK | 0 |

Comment density: **7,190** comment lines / **48,574** code lines = **0.148** (comment:code, using // and # line markers).

Total dependencies (package.json): **24** (7 runtime + 17 dev).

## Git Churn (last 90 days)

Most-frequently-modified files, excluding generated/binary/runtime dirs (includes `public/data`).

| # | File | Commits |
|---|---|---|
| 1 | `docs/app-exploration.md` | 184 |
| 2 | `docs/test-setup-playbook.md` | 180 |
| 3 | `src/components/spells/Spells.jsx` | 29 |
| 4 | `src/components/spells/Spells.test.jsx` | 23 |
| 5 | `src/components/equipment-items/EquipmentItems.jsx` | 18 |
| 6 | `src/components/magic-items/MagicItems.jsx` | 16 |
| 7 | `src/components/monsters/MonsterSearch.jsx` | 14 |
| 8 | `src/components/rules/Feats.jsx` | 13 |
| 9 | `scripts/check-data-quality.mjs` | 13 |
| 10 | `src/hooks/useSearchIndex.js` | 12 |

## Methodology & Notes

- Source file types counted: `.js .jsx .ts .tsx .py .go .rs .java .c .h .cpp .hpp .swift .rb .php .sh .yaml .yml`. JSON is tracked separately.
- Test file = path under `/test/ /tests/ /__tests__/ /spec/` or filename matching `*.test.* *.spec.* *_test.* test_*.*`.
- `Data JSON` = `public/data/**`; `Config JSON` = every other `.json`.
- Excluded dirs: built-in generated/vendored/binary dirs plus `.opencode, .playwright-mcp, public/models, public/audio` from `--exclude`.
- File size distribution & largest production files are scoped to `src/`.
