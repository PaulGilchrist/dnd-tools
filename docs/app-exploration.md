# dnd-tools — App Exploration Map

> **FOLD STAMP 2026-12-13** — the run 62–71 generation folded into `docs/app-exploration-archive-2026-12-13.md` at the completion of run 71 (owner-approved; the map was FOLD-DUE — two consecutive zero-bug cycles with every floor-menu probe class descended on its lane family). Archive rows are stale working memory — descend before trusting. Mechanics (setup recipes, selectors, pitfalls) live in `docs/test-setup-playbook.md`. Run numbering: last explorer descent = run 71; pause-gate cycles: runs 72–73 (2026-12-13); the next `e2e-explore` cycle is run 74.

> **RUN 72 (2026-12-13) — pause-gate cycle, floor UNREACHABLE by design.** novelty: no new surface descended — the shipped-surface gate found NOTHING to descend (`git log` since `75e0b61` = only the docs-only fold `4891fe3`; no `.opencode/plans/` Status line ships an unexplored feature), so per the pause contract this run spent its budget on baseline smoke only: cold boot in a fresh isolatedContext partition verified the root→/spells redirect, 341 spell cards, cold-boot storage writes exactly `spellFilter`+`theme`, 0 console errors/warnings, dice tray present, 5e nav (no 2024-only links); monster-search direct load verified 636 cards + `monsterFilter` mount-write. One NEW playbook selector bullet: nav group links sit in collapsed dropdowns at ALL widths (dropdown-item click times out; deep-link or open the dropdown first). 0 bug files, 0 backlog entries. PAUSE RE-PROPOSED (see CYCLE STATUS).

> **RUN 73 (2026-12-13) — pause-gate cycle, floor UNREACHABLE by design.** novelty: no new surface descended — the shipped-surface gate re-verified live and EMPTY (`git log 75e0b61..HEAD` = only the docs-only fold `4891fe3`; the sole active plan `04-dice-roller.md` carries an explicit "explored e2e 2026-12-12 (run 40), coverage deep" Status line; the recent `improve(...)` commits — filter-reset, entity-decode, smart-quote, fresh-start-hint — all have archive coverage mentions), so per the pause contract this run spent its budget on baseline smoke only: a fresh isolated-partition cold boot verified the root→/spells redirect, 341 spell cards, 6 dice-tray buttons, 5e nav WITHOUT any 2024-only link, cold-boot storage writes exactly `spellFilter`+`theme`, and 0 console errors/warnings. Persistent profile untouched (read-only census: 10 pre-existing keys, incl. the vestigial `racesFilter2024` remnant — not this run's; see playbook). 0 bug files, 0 backlog entries. PAUSE RE-PROPOSED (see CYCLE STATUS).

> **CYCLE STATUS: PAUSED pending newly shipped features.** The floor menu is exhausted on this generation — every lane family (spells, monsters, monster lore, magic items, equipment, rules + reference pages, 2024-only lanes, locations, version toggle, palette, deep links, persistence, dice roller, print, themes, cross-tab sync) carries deep current-generation coverage in the archive's Coverage table. A run-73+ cycle should ONLY descend NEWLY SHIPPED surfaces: check `.opencode/plans/` Status lines and `git log` for commits newer than `75e0b61` (2026-12-13) first; with nothing shipped, exit early and re-propose the pause rather than churning verified ground. The two remaining shallow archive rows (palette invisible-char class; monster stat-block `spell_attack` spot check) are refinements of archive-deep lanes, not unswept ground — descend them only as add-ons to a shipped-surface run. Run 73 (2026-12-13) re-verified the gate: still empty (only the docs Fold since `75e0b61`); pause stands — next gate check = run 74.

## Priority Targets (deepen first)

(none — seeded only when a feature ships; see CYCLE STATUS above)

## Coverage (fresh stub — the run 62–71 table lives in `docs/app-exploration-archive-2026-12-13.md`)

| Lane | Depth (date) | Verified by / notes | Key source paths |
|---|---|---|---|

## Depth Seeds (claims — cleared this run where re-derived live)

(none yet)

## Improvement backlog

(empty)

## Blocked / not verified

- Clipboard DENIAL path remains structurally unverifiable in the headless profile (carried since run 66).
- VersionGated-notice Switch-button funnel re-run after `e66bed4`: skipped by judgment (same `updateRuleVersion` via='nav' setter as the nav buttons) — descend only if a future change touches that setter's call sites.
