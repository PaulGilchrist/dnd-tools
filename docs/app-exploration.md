# dnd-tools — App Exploration Map

> **FOLD STAMP 2026-12-12** — runs 53–61 generation folded into `docs/app-exploration-archive-2026-12-12-2.md`; stub rebuilt during run 62. Archive rows are stale working memory — descend before trusting. Mechanics (setup recipes, selectors, pitfalls) live in `docs/test-setup-playbook.md`. Run numbering: last explorer descent = run 63; the next `e2e-explore` cycle is run 64.

## Run 63 header (2026-12-13)

**novelty:** four never-paired surface × probe-class tuples descended live, all on corrupt-storage / hostile-URL vehicles in a fresh isolated partition: (1) **deep-link × corrupted version-suffixed storage** — `spellFilter2024` corrupt (non-JSON AND wrong-typed-JSON shapes) × `?index=fire-bolt` cold load under 2024: read-guard warn ×2 / sanitizeFilter warn ×2 (exact field list), 0 errors, filter converged to defaults, and the URL-derived expansion landed simultaneously at the 61px below-fold contract (scrollY 13268, rect.top 61) — this also CLEARS the carried "61px below-fold landing unverified" marker; (2) **corrupt lane key × merged-index URL** — `magicItemsFilter` non-JSON × `?name=bag&index=bag_of_beans` (effect-persist: ZERO warns, expansion landed, scroll-skip guard as mapped) and `equipmentItemsFilter` × the same merged shape on equipment (write-through: exactly ONE read-guard warn for non-JSON, silent convergence for valid-JSON `{"a":1}`); (3) **reload-during-lazy-chunk × merged-param URL** (the run-61 carry) on the equipment lane — cancelled import left zero trace, 4 filtered cards + expanded target + 0 errors post-reload; (4) **two-tab divergent-version × merged-param expand** on monster search — other tab's nav version click (2024→5e) synced via storage event with the watching tab's `#goblin` expansion, filter, and URL fully preserved, no reload (version-agnostic lane held). **Outcome: 0 bugs filed — every contract held.** Baseline ceremony: run-62's top open item (`bug-2024-classes-data-drift-upstream`) confirmed CLOSED in `resolved/` (`0db7368`), `sync-data:check` drift=0, and the new `syncDrift.test.js` gate (`fc8dd8a`) verified green. Probe-mechanics note: the run-56 lane-route-map pitfall was re-hit twice by URL guessing (`/equipment`, `/monsters` → NotFound catch-all — correct app behavior, docs already correct).

## Priority Targets (deepen first)

Seeds for run 64:

1. **Palette × extreme filter combinations** (the last unpaired tuple from the run-62 seed list) — palette navigation landing onto a lane whose target is hidden by an extreme filter state (inverted CR/XP range, zero-match bookmarked-only) → DeepLinkHiddenNotice/empty-state interaction.
2. **Two-tab divergent-version × VERSION-SUFFIXED lane** — run 63's cross-tab probe rode the version-agnostic monster lane; the un-probed half is a suffixed-key lane (spells): one tab toggles version while the other holds a `?index=` cold-load — lane dataset swap × key-suffixed filter × expansion survival.
3. **Archive-depth lanes** (spells known/prepared, monster lore deep, rules reference pages, themes, print, dice roller, keyboard contracts) — archive runs 21–61 covered them deep; re-derive only if `git log` shows post-row commits the map doesn't account for. `git log 55d23b2..HEAD` at run-63 close: `26caf4a`, `0db7368` (drift-loop close), `fc8dd8a` (syncDrift gate), `c09e93d` (docs) — no lane-component commits, so archive rows stand.
4. **Carried Blocked/not-verified premises** (descend only if the premise changes): clipboard-permission DENIAL path (structurally unverifiable headless).

## Coverage (run-63 descent; untouched lanes carry the archive generations)

| Lane | Depth (date) | Verified by / notes | Key source paths |
|---|---|---|---|
| Spells — corrupt version-suffixed key × deep link | deep (2026-12-13, run 63) | `spellFilter2024` non-JSON × `?index=fire-bolt` under 2024: read-guard warn ×2, 0 errors, defaults converge, expansion landed at 61px below fold (scrollY 13268); wrong-typed-JSON shape: sanitizeFilter warn ×2 naming `[levelMin, name, status]` in defaults order | `src/components/spells/`, `src/hooks/useSpellFilter.js`, `src/utils/filterUrl.js`, `src/utils/localStorage.js` |
| Monster search — two-tab divergent-version × merged-param expand | deep (2026-12-13, run 63) | watching tab on `?name=goblin&index=goblin` (9 cards, `#goblin` active); other tab's real 5e click synced nav + `ruleVersion` via storage event; cards/expansion/URL/filter all preserved, no reload | `src/components/monsters/`, `src/context/RuleVersionContext.jsx`, `src/hooks/useMonsterFilter.js` |
| Magic items — corrupt key × merged-index URL | deep (2026-12-13, run 63) | non-JSON `magicItemsFilter` × `?name=bag&index=bag_of_beans`: ZERO warns (URL branch wins at mount), 7 cards, expansion landed, header-visibility scroll-skip re-confirmed (top 379, scrollY 0) | `src/components/magic-items/`, `src/utils/magicItemFilterUrl.js` |
| Equipment — corrupt key × merged-index URL + reload-during-lazy-chunk × merged-param | deep (2026-12-13, run 63) | non-JSON key: exactly ONE read-guard warn then converge (write-through contract); `{"a":1}`: silent converge; chunk-stall reload at 800ms: clean render (4 cards), `#bagpipes` expanded, 0 errors | `src/components/equipment-items/`, `src/utils/equipmentFilterUrl.js` |
| Spells filter lane (URL expansion contract) | deep (2026-12-13, run 62) | merged-param cold load (`?name=fire&index=fire-bolt`) → collapse strips only `?index=` → Back re-expands → Forward re-collapses; typing-no-fight leg | `src/components/spells/`, `src/hooks/useSpellFilter.js`, `src/utils/filterUrl.js`, `src/utils/cardIndexParams.js` |
| Monster search (URL expansion contract) | deep (2026-12-13, run 62) | triple-param merged URL full Back/Forward cycle; persisted-filter-hides-deep-link gotcha hit+recovered | `src/components/monsters/`, `src/hooks/useMonsterFilter.js`, `src/utils/monsterFilterUrl.js` |
| Magic items (URL expansion contract) | deep (2026-12-13, run 62) | `?name=bag&index=bag_of_beans` full cycle; scroll-skip guard re-confirmed | `src/components/magic-items/`, `src/utils/magicItemFilterUrl.js` |
| Equipment (URL expansion contract) | deep (2026-12-13, run 62) | `?name=bag&index=bagpipes` full cycle | `src/components/equipment-items/`, `src/utils/equipmentFilterUrl.js` |
| Player classes (2024 level panels) | shallow (2026-12-13, run 62) | fighter/monk level-fix render + cleric spellcasting summary; archive runs 28–31 went deep (subclass/major URL sync, dual-expansion fix). Data-drift loop CLOSED run 63 (`0db7368`, drift=0) | `src/components/rules/player-classes/`, `src/hooks/usePlayerClassLogic.js`, `src/utils/classUtils.js` |
| Monster lore (grouping sanity) | shallow (2026-12-13, run 62) | 14 groups + Dragon 18 subtypes post-`55d23b2`; archive runs 21/22 deep (accordion, URL sync, triple-nesting) | `src/components/monsters/MonsterLore*`, `src/utils/monsterGrouping.js` |
| Monster stat block (spell_attack clause) | shallow (2026-12-13, run 62) | sign-fix spot check on adult-red-dragon; archive run 35 deep (rays, print, legendary pools) | `src/utils/monsterActionDetails.js`, `src/components/common/MonsterCard.jsx` |
| Sync/data integrity | deep (2026-12-13, run 63) | drift=0 verified; the vitest drift gate (`src/utils/syncDrift.test.js`, `fc8dd8a`) exists and passes — drift is now caught by `npm run test:run`, superseding the run-62 "no gate" backlog note | `scripts/sync-data.mjs`, `src/utils/syncDrift.test.js`, `src/utils/classesDataIntegrity.test.js` |
| All other lanes (rules reference pages, 2024-only lanes, locations, version toggle, palette, deep links, persistence, dice roller, print, themes, keyboard) | not re-explored this stub generation | covered deep by archive runs 21–61 (`docs/app-exploration-archive-2026-12-12*.md`); re-derive before trusting | see archive rows |

## Depth Seeds (claims — cleared this run where re-derived live)

- **URL-derived expansion on all four filter lanes (`51a000e`):** VERIFIED LIVE run 62 — merged-param cold load expands, Back re-expands, Forward re-collapses, collapse strips only `?index=`. Run 63 additionally exercised the merged shape through corrupt-key and chunk-reload vehicles with no divergence.
- **Deep-link landing contract (61px + visibility guard):** BOTH legs now live — the below-fold 61px landing re-derived run 63 (spells `?index=fire-bolt` under corrupt storage: settled scrollY 13268, rect.top 61, stable across reads); the guard-skip leg re-confirmed run 62 + run 63 (magic-items merged load, header fully visible → scroll skipped). Carried markers CLEARED.
- **Back/Forward filter re-apply (`useUrlFilterReapply`):** PARTIALLY re-derived — filters stayed applied across Back/Forward on all four lanes run 62 (implicit re-apply), but the dedicated field-wise bail/idempotency legs were not independently probed (carried — unverified).
- **Palette selection invariants + lazy-index states:** carried — unverified (archive runs 56/57/59 deep).
- **2024-only routes × `?index=` under non-default version:** carried — unverified (archive runs 58/59).
- **Card keyboard-toggle contract:** carried — unverified (archive run 59).
- **Monster-search extreme filter combinations:** carried — unverified (archive run 58).
- **Shared filter-URL handler factory (`laneFilterUrl.js`):** run 63 exercised magic-items/equipment merged URLs through real browser flows with corrupt keys — no divergence (carried — unit-level legs unverified; archive run 53).
- **Two-tab version sync × card-lane expansion:** VERIFIED run 63 on the version-agnostic monster lane (expansion + filter + URL preserved through a storage-event-driven version flip). The version-SUFFIXED-lane half (spells) remains un-probed — see Priority Targets.

## Improvement backlog

- (2026-12-13, run 63) **Bare parent/key paths fall through to NotFound.** `/dnd-tools/monsters` (the Monsters dropdown's parent — children live at `/monsters/search` and `/monsters/lore`) and `/dnd-tools/equipment` (nav key for the `/equipment-items` lane) both render the "Page not found" catch-all. Both were hit live this run by plausible URL guesses. Non-blocking options: add `<Navigate>` redirects for the bare keys (`/monsters` → `/monsters/search`, `/equipment` → `/equipment-items`) alongside the existing legacy `/2024/*` redirects, or a "did you mean" hint in `NotFound`. Likely location: `src/App.jsx` route table + `src/config/navRoutes.js` (which already carries the key↔path mapping). Note: the probe-side lesson (build URLs from navRoutes, not nav labels) is already a playbook pitfall — this entry is only about the app-side affordance.

## Blocked / not verified

- Clipboard DENIAL path remains structurally unverifiable in the headless profile (carried). No new blockers this run.
