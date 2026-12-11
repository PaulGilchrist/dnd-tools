# dnd-tools — App Exploration Map

> **FRESHLY FOLDED 2026-12-10** (the run-13-generation map — runs 6–13 working memory — archived to `docs/app-exploration-archive-2026-12-10-2.md`; runs 1–5 remain in `docs/app-exploration-archive-2026-12-10.md`). ⚠️ Per-section details from the archive are STALE working memory, not live claims — **re-derive everything live**; trust the archive only for what to probe next, never for what the app currently does. Since the last fold the archived map absorbed: the data-fetch error-state closure (`51b5022` parity pass + `1f3b672` remaining-8-lanes fix), the monster-lore coverage REJECTED-by-owner verdict (`53a4cc6`), and two slugify-convention improvements (`8ff572e` fighting-styles palette param, `58f9ac5` weapon-mastery ids) — archived rows describing those areas' PRE-fix behavior are obsolete by construction.

**Run header — (fill on next run: date, run 14, novelty claim or explicit floor-exhaustion note).**

## Priority Targets (deepen first)

Seeds for the next `e2e-explore` cycle — every one is an unverified carry-over or an unpaired surface × probe-class tuple from the folded map:

1. **Maneuvers2024 expanded-card print variant** *(carried — unverified)*: run 13 audited maneuvers COLLAPSED (2pp Letter, h1-only census, 20/20 names). The expanded variant (long card bodies + action-type filter panel) has never been probed — the recipe is one `?index=` deep-link (the lane writes `?index=` on expand) + the Real-PDF card-lane recipe (playbook).
2. **Dedicated fresh-tab console-cleanliness re-run** *(carried from Blocked)*: run 13's tab-0 console errors were attributed to the persistent-profile `addInitScript` artifact (MutationObserver, `<anonymous>` frames); isolated-context sweeps ran artifact-free but no dedicated clean-tab re-run was performed. Re-verify in a fresh isolated tab before any console-cleanliness claim depends on the old rows.
3. **Unpaired surface × probe-class tuples** (the floor menu has never paired these):
   - **locations × real-PDF with an expanded card** — the card-lane PDF audit recipe (page-top fragment scan + name completeness + leak grep) has never run on locations; the expanded card carries the map image.
   - **palette Enter × filter-hidden target on effect-persist lanes** (magic-items/equipment) — DeepLinkHiddenNotice + Reveal were only proven via manual storage seeding; the palette-driven write path into a hidden target is unprobed.
   - **corrupt filter key × cold `?index=` deep-link on effect-persist lanes** (spells/monsters/magic-items) — corrupt-key convergence was proven on the write-through lanes and equipment's `?index=` mount; the effect-persist lanes' unconditional mount write × corrupt key × deep-link is unprobed.
   - **version toggle × dirty mid-edit filter state on write-through lanes** (equipment/2024 feats) — toggles were proven on clean/persisted filters; a half-typed filter state × toggle is unprobed.
   - **cross-tab storage sync × 2024-only lanes** (weapon-mastery/backgrounds2024/maneuvers2024) — storage-event live swap is verified on feats (42→71 cards); the 2024-only lanes' in-place swap without reload is unpaired.
   - **rules-general × real-PDF with an active search query** — the print audits ran without a query; `<mark>` highlights × print (do marks print? do they leak?) is unprobed.
4. **Deep-link case-tolerance + palette normalization disciplines** *(carried)*: filter lanes are case-STRICT (run 11 matrix); any `rankMatches`/`normalizeForMatch` change must be re-probed with BOTH query forms + mixed case + empty/whitespace-only (playbook QUERY-FORMAT RULE).
5. **Clipboard-permission variance** *(carried — untestable)*: non-secure-context denial paths remain unverifiable in the headless profile; only re-probe if a new denial surface appears.

**Closed — do not re-probe or re-file (owner verdicts / shipped fixes):**
- **Monster-lore coverage gap: REJECTED BY DESIGN (owner verdict, Paul)** — not every monster has its own lore; the curated arrays ARE the authoritative lore set. Never re-file the coverage gap or unlisted-monster `?index=` no-ops; do not probe for a 636/636 sync (`53a4cc6`, `.opencode/plans/resolved/bug-monster-lore-coverage-gap.md`).
- **Data-fetch error state: SHIPPED** — all 17 data lanes render state-error + "Try again" with in-place recovery (`51b5022` parity pass + `1f3b672` remaining-8-lanes fix; 8 co-located `dataError` test files). The weapon-mastery ErrorBoundary crash and the maneuvers/rules-general blame-absence states are closed.
- **Fighting-styles palette-param drift: CLOSED** (`8ff572e` — palette path slugified to match the lane DOM ids; `?index=` stays inert by design).
- **Weapon-mastery raw-name ids: CLOSED** (`58f9ac5` — lane ids + palette param slugified together; `?index=` remains INERT on the flat list by design).

## Depth Seeds (claims to beat)

The folded map's deepest verified claims (runs 6–13) — all *(carried — unverified)* since this fold; a fresh run should attempt to BREAK these rather than re-confirm them:

- Deep-link landing is lane-uniform at `rect.top ≈ 61` — sub-pixel snap means assert with tolerance `< 1`, never `=== 61`; the `maxScrollY` ceiling is physics, not regression, for bottom-of-list targets. ISOLATED-CONTEXT TABS OPEN AT ~997px VIEWPORT HEIGHT — always `browser_resize` to 1280×720 BEFORE deep-link landing probes or the ceiling fires on targets reachable at the contract viewport.
- The classes-lane scroll-override race is CLOSED (`d550e60`, verified run 8) — don't re-audit unless the lane changes.
- 2024 races render subraces with VERSION-SPLIT class names (`.subrace-item` vs 5e `.subrace-card`) — a selector written against one version reads the other as "missing"; subraces are deep-linkable in BOTH versions.
- Corrupt-filter repair is lane-UNIFORM: every filter-persisting lane repairs in memory AND rewrites the key on mount; dev StrictMode double-fires the warn (×2 per corrupt load) — dev warnings are not contract violations.
- Filter-key suffixes: equipment/monsters/magic-items keys are UNSUFFIXED (shared datasets); feats/races/spells keys are version-suffixed (`getVersionedStorageKey`) — check the lane component's usage before probing any key.
- The command palette's version-scoped datasets follow the ACTIVE rule version LIVE (no reload): a version-scoped entity can only exist in the palette under its own version.

## Coverage

_(fresh table — re-derive each lane live on the next run; depth legend and "Verified" column semantics per the archived maps.)_

| Lane | Depth | Verified | Key source paths | Notes |
|---|---|---|---|---|
| _(to be filled by next `e2e-explore` run)_ | | | | |

## Blocked / not verified

- Clipboard-permission variance in non-secure contexts — structurally unverifiable in the headless profile; carried as Priority Target 5.
- Magic-items "varies"/compound rarity values (14 items): match no rarity dropdown option under exact matching; whether they SHOULD be rarity-filterable is an upstream data-normalization question (dnd-campaign-suite) — black-box unanswerable.
- Deployed GitHub Pages site — local is the reference; only compare if a production-only symptom appears.

## Improvement backlog

_(live open-items list; `e2e-implement-improvements` removes bullets once resolved. NOT bug files.)_