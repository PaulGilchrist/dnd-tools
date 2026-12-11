# dnd-tools — App Exploration Map

> **FRESHLY FOLDED 2026-12-11** (the run-14–19-generation map — runs 14–19 working memory on the run-13-generation stub — archived to `docs/app-exploration-archive-2026-12-11.md`; the run-6–13 map remains in `docs/app-exploration-archive-2026-12-10-2.md`, runs 1–5 in `docs/app-exploration-archive-2026-12-10.md`). ⚠️ Per-section details from the archives are STALE working memory, not live claims — **re-derive everything live**; trust an archive only for what to probe next, never for what the app currently does. Since the last fold the archived map absorbed: the maneuvers2024 persistence (`1f7bcc9`) + hidden-notice (`d62976c`) descents; the palette Enter-empty-guard fix (`4a1c8d6`) + nine-class re-descent; the theme lane's first descent plus the OS-light flash fix (`96ad061`) and toggle a11y (`e004dfe`); the locations ghost-page fix (`34338ba`) and fey-spirit image rename (`a34c5d3`); first descents of NotFound/ErrorBoundary, the palette empty-query class, backgrounds2024/weapon-mastery cross-tab proofs, the FEATS lane, and the SPELLS filter lane; and the two improvements shipped by this fold's implementing run — `045347f` feats hidden-deep-link notice + `3e9d9cb` spells inverted-level-range hint. Archived rows describing those areas' PRE-fix behavior are obsolete by construction.

## Priority Targets (deepen first)

Seeds for the next `e2e-explore` cycle:

1. **Post-fix descent: feats hidden-deep-link notice** *(new — shipped `045347f`, never live-probed as shipped)*: re-probe the maneuvers five-class pattern on feats (hidden-with-matches notice, zero-match both-conditions EmptyFilterState suppression, Reveal × filter-reset + persist + 61 landing, corrupt-key × `?index=` convergence), PLUS the tuples the implementing run never paired: **version-toggle MID-NOTICE** (toggle 2024→5e with the notice up — the 5e lane has no filter form; does the notice unmount cleanly, and does the gated notice take over for a 2024-only target?) and **palette × 5e roster scoping** on the hidden target (run 19's palette probe was 2024-only).
2. **Post-fix descent: spells inverted-level-range hint** *(new — shipped `3e9d9cb`)*: probe **hint × corrupt `spellFilter2024` × cold `?index=`** convergence (the effect-persist repair path was never paired with the hint), **hint × version-toggle mid-filter**, hint × Reset persistence, and the `''` cleared-numeric sentinel shape (hand-edited `levelMax:""` must render NO empty-interpolated hint — the `Number.isFinite` guard is unit-locked; verify live once).
3. **Equipment × version toggle: the Potion-of-healing pair swap** *(carried — unverified, run 19 seed)*: the lane renders 289 cards under EITHER version, each hiding exactly one of the same-named pair (`potion-of-healing-5e` / `potion-of-healing-2024`) — the swap itself (which variant is visible per version, × toggle, × deep link to the hidden-side variant → VersionGatedContentNotice) has no live probe.
4. **Monsters × corrupt-key deep-link** *(carried, optional)*: 3rd effect-persist lane (magic-items + spells proven run 14) — inferred-uniform; skip unless a regression signal appears.
5. **Deep-link case-tolerance + palette normalization disciplines** *(carried)*: filter lanes are case-STRICT; any `rankMatches`/`normalizeForMatch` change must be re-probed with BOTH query forms + mixed case + empty/whitespace-only (playbook QUERY-FORMAT RULE). The palette's ENTER contract changed with `4a1c8d6` — re-derive from the playbook, never from archive rows.
6. **Clipboard-permission variance** *(carried — untestable)*: non-secure-context denial paths remain unverifiable in the headless profile; only re-probe if a new denial surface appears.
7. **Archive-only depth candidates**: the run-6–13 and run-14–19 archives still hold un-re-verified probe depth (rules-general match-nav details, print audits on lanes not re-touched since) — descend only on a regression signal or a `git log` hit against the lane's source paths.

**Closed — do not re-probe or re-file (owner verdicts / shipped fixes):**
- **Feats filter-hidden `?index=` gap: CLOSED** (`045347f` — DeepLinkHiddenNotice wired; the lane was the last unwired filter lane). Re-probe only via Priority Target 1.
- **Spells inverted-level-range silence: SHIPPED** (`3e9d9cb` — inline hint per owner decision; pass-through semantics deliberately unchanged). Re-probe only via Priority Target 2.
- **OS-light cold-load flash: CLOSED** (`96ad061` pre-paint boot script; the rAF-sampler post-fix probe recorded zero light-fallback frames). Do not re-probe unless `index.html`/`theme.js`/`theme.css` change.
- **Theme-toggle state announcement: CLOSED** (`e004dfe` — dynamic accessible name "Theme: dark/light"; the static "Toggle theme" snapshot form no longer resolves).
- **Palette Enter-empty-guard: post-fix descent COMPLETE (run 17)** — nine probe classes live-proven against `4a1c8d6`; the run-16-era "first item pre-selected + Enter navigates" contract is OBSOLETE by construction. Do not re-derive the old behavior.
- **Cross-tab storage-event notice class: EXHAUSTED** — proven on all three 2024-only lanes (maneuvers run 14, weapon-mastery run 16, backgrounds run 17, the last bidirectional). Do not probe a fourth member.
- **Fold's run-13 unpaired surface × probe-class menu: EXHAUSTED (run 14)** — all six seeded tuples + two carried targets descended live, zero bugs. Do not re-run unless the named source paths change.
- **Monster-lore coverage gap: REJECTED BY DESIGN (owner verdict, Paul)** — the curated arrays ARE the authoritative lore set. Never re-file the coverage gap or unlisted-monster `?index=` no-ops (`53a4cc6`).
- **Data-fetch error state: SHIPPED** — all 17 data lanes render state-error + "Try again" with in-place recovery (`51b5022` + `1f3b672`).
- **Fighting-styles palette-param drift: CLOSED** (`8ff572e`); **weapon-mastery raw-name ids: CLOSED** (`58f9ac5`) — `?index=` stays inert on those flat lists by design.
- **Fey-spirit image rename: CLOSED** (`a34c5d3`; live spot-check passed run 17).
- **Task-brief vocabulary drift (resolved live, never re-chase)**: the brief's "environment filter" (monsters), "status filter known/prepared/unprepared" (actual: `All / Known / Prepared or Known Ritual`), and "weapon-property hover descriptions" (actual: select-driven panel) are STALE BRIEF TEXT, not app defects.

## Depth Seeds (claims to beat)

- The **61px sub-pixel landing** tolerance (`rect.top` ≈ 61 ± <1 at settled scroll) was re-proved in 7+ lane instances through run 17 *(carried — unverified on this generation)* — re-derive live before trusting; the physics-ceiling companion (maxScrollY-limited landings, e.g. maneuvers `trip-attack`) is documented in the playbook. Isolated-context viewport caveat: resize to 1280×720 before landing probes.
- **Theme-flash regression probe**: the rAF first-paint sampler shows ZERO light-fallback frames on an OS-light cold load post-`96ad061` *(carried — unverified)* — re-run only if `index.html`/`theme.js`/`theme.css` change (git log first).
- **Palette Enter-empty-guard contract** (null activeIndex sentinel; Enter inert on empty/whitespace) post-`4a1c8d6` *(carried — unverified)* — mechanics live in the playbook's selection-invariant entry; probe BOTH hyphenated and spaced query forms after any match-logic change.

## Coverage

_(Depth legend: **deep** = multiple probe classes exercised live this cycle; **shallow** = single pass; **not re-verified** = archive depth is stale working memory, descend before trusting. Verified column = date + run that proved the row live.)_

| Lane | Depth | Verified | Key source paths | Notes |
|---|---|---|---|---|

_(No rows yet — this generation starts empty. The run-14–19 Coverage rows live in `docs/app-exploration-archive-2026-12-11.md` as stale working memory.)_

## Blocked / not verified

- Clipboard-permission variance in non-secure contexts — structurally unverifiable in the headless profile; Priority Target 6.
- Magic-items "varies"/compound rarity values (14 items): match no rarity dropdown option under exact matching; whether they SHOULD be rarity-filterable is an upstream data-normalization question (dnd-campaign-suite), black-box unanswerable.
- `jallarsis-storm-of-radiance` (5e, level 7) carries `classes: []` — the app correctly excludes it from every class-filter option; whether upstream SHOULD carry a class list is a dnd-campaign-suite data question. Recorded in the playbook data quirks.
- Deployed GitHub Pages site — local is the reference; only compare if a production-only symptom appears.
- Monster-bookmarked × corrupt-filter deep-link on the MONSTERS lane specifically: inferred-uniform from the magic-items + spells proofs — Priority Target 4 (optional).

## Improvement backlog

_(live open-items list; `e2e-implement-improvements` removes bullets once resolved. NOT bug files.)_
