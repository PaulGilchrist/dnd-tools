# dnd-tools — App Exploration Map

> **FOLD STAMP 2026-12-12** — runs 53–61 generation folded into `docs/app-exploration-archive-2026-12-12-2.md`; this stub was rebuilt during **run 62 (2026-12-13)** descents. Archive rows are stale working memory — descend before trusting. Mechanics (setup recipes, selectors, pitfalls) live in `docs/test-setup-playbook.md`. Run numbering: last explorer descent = run 62; the next `e2e-explore` cycle is run 63.

## Run 62 header (2026-12-13)

**novelty:** first live descent of (1) the `51a000e` **Back/Forward expansion-sync × merged-param URL** contract on ALL FOUR filter lanes — cold merged entry → collapse strips only `?index=` → Back re-expands from the URL (doc-marker no-reload proof) → Forward re-collapses, plus the typing-no-fight leg (typed zero-match hides the card, clearing the input restores the URL-derived expansion, URL untouched) — contract held on every lane, zero divergence; and (2) the **`55d23b2` "Test Bug Fixes" regression wave** (landed after the fold, unaccounted at fold time) — 2024 classes level-fix live render (fighter ASI panel section@4, monk Heightened trio@10 with none@2), `spell_attack_bonus` sign clause ("Spell attack: +12", no `++`), monster-lore grouping sanity post-`resolveParentType` fallback removal (14 groups, Dragon 18 subtypes, 0 console errors), cleric spellcasting-summary no-dangling-label check. **Outcome: 1 bug filed** — `bug-2024-classes-data-drift-upstream.md` (the `55d23b2` data fixes never landed upstream; `sync-data:check` drift=1; next sync reverts them). Static-analysis pass over the rest of `55d23b2` found no other live-visible risk (details below).

## Priority Targets (deepen first)

Seeds for run 63:

1. **Close the drift loop** — `bug-2024-classes-data-drift-upstream.md` is the top open item (e2e-fix-bugs): fix upstream in dnd-campaign-suite, sync, verify drift=0 + the two `classesDataIntegrity` locks pass.
2. **Never-paired surface × probe-class tuples (deepen-first, all carried from the fold stub):**
   - **Reload-during-lazy-chunk × merged-param URL** — the run-61 carry: the reload recipe (playbook) stalls a lane chunk on a URL carrying both filter and index params.
   - **Two-tab divergent-version × merged-param expand** — same-context tabs, one toggles version while the other expands a merged-param card (storage-event sync × version-keyed lane swap).
   - **Corrupt-lane-key × merged-index-URL both-conditions on magic-items/equipment** — corrupt key × URL filter params warn-asymmetry census (run 53 recipe) was done on FILTER params only, NOT corrupt-key × merged-index URLs; expect the documented read-guard/sanitizeFilter warn signatures ×2 StrictMode.
   - **Deep links × cold-load with corrupted version-suffixed storage** — e.g. `spellFilter2024` corrupt × `?index=` cold load on spells: read-guard warn contract × URL-derived expansion landing simultaneously.
   - **Palette × extreme filter combinations** — palette navigation landing onto a lane whose target is hidden by an extreme filter state (inverted CR/XP range, zero-match bookmarked-only) → DeepLinkHiddenNotice/empty-state interaction.
3. **Archive-depth lanes** (spells known/prepared, monster lore deep, rules reference pages, themes, print, dice roller, keyboard contracts) — the archive generations (runs 21–61) covered them deep; re-derive only if `git log` shows post-row commits the map doesn't account for. NOTE for run 63: `git log 55d23b2..HEAD` was empty at run-62 close; re-check for new commits first.
4. **Carried Blocked/not-verified premises** (descend only if the premise changes): clipboard-permission DENIAL path; PlayerClassFeatures "Features" header (data-unreachable — no `features` arrays... verify: `55d23b2` census found NO `prerequisites` arrays anywhere in either classes.json either, so the classUtils `getPrerequisites` rewrite is defensive-only); diacritics/NFC palette classes; run-59 machine-gun lost-toggle (harness artifact); magic-items "varies"/compound rarity + `jallarsis-storm-of-radiance` `classes: []` + fighting-styles era-mixed dataset (upstream questions).

## `55d23b2` regression-wave dispositions (run 62, static + live)

- **LIVE-VERIFIED CLEAN:** fighter ASI@4 + monk Heightened trio@10 render in the 2024 cumulative level panel (`.selected-level-features`, repeated `Level N:` labels — see the duplicate-label split pitfall in the playbook); `spell_attack_bonus` renders "Spell attack: +12" (no `++`/`--` in any `.monster-action-clause` on adult-red-dragon); monster-lore 14 groups + Dragon expansion unaffected by the `resolveParentType` fallback removal; cleric 2024 spellcasting summary has no dangling `Level :` label or leading-comma artifact; `useMonsterFilter` type-guard is defensive (consolidated dataset always carries type).
- **STATIC-CLEAN (no live probe needed):** `useSpellPersistence`/`useMonsterBookmarks` dead-API removals (`saveKnown`/`savePrepared`/`updateKnown`/`updatePrepared`/`saveBookmark` — zero remaining consumers, grep-verified); `Monster2024` `version` prop removal (MonsterCard never reads a `version` prop); `theme.css` token removals (`--background-color-header: #232` and `--background-color-item-tag-more: #665500` were DUPLICATES shadowed by later same-face declarations `#0c481a`/`#ffc107` at theme.css:94/105 — dead-value cleanup, computed styles unchanged; `--shadow_selected` had zero consumers); `classUtils.getPrerequisites` rewrite (no `prerequisites` arrays exist in either classes.json — defensive path only); `fieldFormatters.asDicePair`/`asPlus` totality changes (malformed-data-only paths, unit-locked); `Feat2024`/`Maneuver2024` `onExpand?.()` guards (parents always pass the prop); `*_FILTER_PARAM_KEYS` export→const (no external importers, grep-verified).
- **THE ONE DEFECT:** the `public/data/2024/classes.json` level fixes → `bug-2024-classes-data-drift-upstream.md`.

## Coverage (rebuilt during run-62 descent; untouched lanes carry the archive generations)

| Lane | Depth (date) | Verified by / notes | Key source paths |
|---|---|---|---|
| Spells filter lane (URL expansion contract) | deep (2026-12-13, run 62) | merged-param cold load (`?name=fire&index=fire-bolt`: 7 cards, expanded, filter applied) → collapse strips only index → Back re-expands (no reload) → Forward collapses; typing-no-fight leg | `src/components/spells/`, `src/hooks/useSpellFilter.js`, `src/utils/filterUrl.js`, `src/utils/cardIndexParams.js` |
| Monster search (URL expansion contract) | deep (2026-12-13, run 62) | triple-param merged URL (`?name=goblin&size=Small&index=goblin`: 5 cards) same full Back/Forward cycle; also hit+recovered the persisted-`monsterFilter`-hides-deep-link gotcha live | `src/components/monsters/`, `src/hooks/useMonsterFilter.js`, `src/utils/monsterFilterUrl.js` |
| Magic items (URL expansion contract) | deep (2026-12-13, run 62) | `?name=bag&index=bag_of_beans` full cycle; cold-load scroll correctly SKIPPED by the header-visibility guard (header at ~380, fully visible) — guard re-confirmed | `src/components/magic-items/`, `src/utils/magicItemFilterUrl.js` |
| Equipment (URL expansion contract) | deep (2026-12-13, run 62) | `?name=bag&index=bagpipes` full cycle | `src/components/equipment-items/`, `src/utils/equipmentFilterUrl.js` |
| Player classes (2024 level panels) | shallow (2026-12-13, run 62) | fighter/monk level-fix render + cleric spellcasting summary; archive runs 28–31 went deep (subclass/major URL sync, dual-expansion fix) | `src/components/rules/player-classes/`, `src/hooks/usePlayerClassLogic.js`, `src/utils/classUtils.js` |
| Monster lore (grouping sanity) | shallow (2026-12-13, run 62) | 14 groups + Dragon 18 subtypes post-`55d23b2`; archive runs 21/22 deep (accordion, URL sync, triple-nesting) | `src/components/monsters/MonsterLore*`, `src/utils/monsterGrouping.js` |
| Monster stat block (spell_attack clause) | shallow (2026-12-13, run 62) | sign-fix spot check on adult-red-dragon; archive run 35 deep (rays, print, legendary pools) | `src/utils/monsterActionDetails.js`, `src/components/common/MonsterCard.jsx` |
| Sync/data integrity | shallow (2026-12-13, run 62) | `sync-data:check` run once → drift=1 bug filed; no CI gate exists (see backlog) | `scripts/sync-data.mjs`, `src/utils/classesDataIntegrity.test.js` |
| All other lanes (rules reference pages, 2024-only lanes, locations, version toggle, palette, deep links, persistence, dice roller, print, themes, keyboard) | not re-explored this stub generation | covered deep by archive runs 21–61 (`docs/app-exploration-archive-2026-12-12*.md`); re-derive before trusting | see archive rows |

## Depth Seeds (claims — cleared this run where re-derived live)

- **URL-derived expansion on all four filter lanes (`51a000e`):** VERIFIED LIVE run 62 (2026-12-13) — `shownCard` derives from `?index=` on cold load, Back re-expands (doc-marker no-reload proof on all four lanes), Forward re-collapses, collapse strips ONLY `?index=` (index-only-merge confirmed: `?name=…&index=…` → `?name=…`), typing never touches the URL and clearing a typed zero-match restores the expansion. Cleared of carry marker.
- **Deep-link landing contract (61px + visibility guard):** PARTIALLY re-derived run 62 — the header-visibility guard SKIP re-confirmed live (magic-items cold merged load: header fully visible at ~380 → scroll skipped, scrollY 0, natural position). The 61px below-fold landing itself NOT re-probed this run (carried — unverified; archive runs 55/56 deep).
- **Back/Forward filter re-apply (`useUrlFilterReapply`):** PARTIALLY re-derived — filters stayed applied across Back/Forward on all four lanes this run (implicit re-apply), but the dedicated field-wise bail/idempotency legs were not independently probed (carried — unverified).
- **Palette selection invariants + lazy-index states:** carried — unverified (archive runs 56/57/59 deep).
- **2024-only routes × `?index=` under non-default version:** carried — unverified (archive runs 58/59). NOTE: this run's version toggle to 2024 + monster-lane probes ran clean under 2024 (consolidated dataset version-agnostic).
- **Card keyboard-toggle contract:** carried — unverified (archive run 59).
- **Monster-search extreme filter combinations:** carried — unverified (archive run 58).
- **Shared filter-URL handler factory (`laneFilterUrl.js`):** carried — unverified (archive run 53); run 62 exercised the same URLs through real browser flows without divergence.

## Improvement backlog

- **2026-12-13 (run 62): no automated gate catches `sync-data` drift.** The drift bug was only found by an explicit manual `npm run sync-data:check`. A cheap repo-side early-warning exists (the `classesDataIntegrity.test.js` value locks fail after a reverting sync) but it only covers the two pinned values, not the file as a whole. Candidate: a CI step or co-located vitest that runs `sync-data:check` when the sibling repo is present (skip-with-pass otherwise, since CI lacks `../dnd-campaign-suite`), or a checksum manifest committed alongside the data. Non-blocking; likely files: `scripts/sync-data.mjs`, a new `src/utils/syncDrift.test.js` or CI workflow.
- **2026-12-13 (run 62): the cumulative 2024 level panel repeats `Level N:` once per feature**, which is correct for humans but made automated section-parsing fragile (probe artifact twice this run). No user-facing change suggested; recorded here only so future probes/tests group by label occurrences instead of keyed maps (playbook pitfall covers the probe side).

## Blocked / not verified

- The 61px below-fold deep-link landing was NOT re-probed this run (every landing probed sat above the guard threshold); the guard-skip leg was re-confirmed instead. Not a blocker — archive runs 55/56 cover it deep; re-probe only if `src/data/utils.js` scroll code changes.
- Clipboard DENIAL path remains structurally unverifiable in the headless profile (carried).
