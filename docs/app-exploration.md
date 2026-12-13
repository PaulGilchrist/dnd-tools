# dnd-tools — App Exploration Map

> **FOLD STAMP 2026-12-13** — the run 62–71 generation folded into `docs/app-exploration-archive-2026-12-13.md` at the completion of run 71 (owner-approved; the map was FOLD-DUE — two consecutive zero-bug cycles with every floor-menu probe class descended on its lane family). Archive rows are stale working memory — descend before trusting. Mechanics (setup recipes, selectors, pitfalls) live in `docs/test-setup-playbook.md`. Run numbering: last explorer descent = run 71; the next `e2e-explore` cycle is run 72.

> **CYCLE STATUS: PAUSED pending newly shipped features.** The floor menu is exhausted on this generation — every lane family (spells, monsters, monster lore, magic items, equipment, rules + reference pages, 2024-only lanes, locations, version toggle, palette, deep links, persistence, dice roller, print, themes, cross-tab sync) carries deep current-generation coverage in the archive's Coverage table. A run-72 cycle should ONLY descend NEWLY SHIPPED surfaces: check `.opencode/plans/` Status lines and `git log` for commits newer than `75e0b61` (2026-12-13) first; with nothing shipped, exit early and re-propose the pause rather than churning verified ground. The two remaining shallow archive rows (palette invisible-char class; monster stat-block `spell_attack` spot check) are refinements of archive-deep lanes, not unswept ground — descend them only as add-ons to a shipped-surface run.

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
