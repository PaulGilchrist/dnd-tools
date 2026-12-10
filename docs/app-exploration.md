# dnd-tools — App Exploration Map

> **FOLDED 2026-12-10** (runs 1–5 archived to `docs/app-exploration-archive-2026-12-10.md`). Archive details are STALE working memory — re-derive live; trust the archive only for what to probe next.

**Run header — 2026-12-10, run 6 (first post-fold).**
novelty: first live descent of the REAL-PDF print pipeline (priority target 1 — `page.pdf()` + pdftotext inspection; harness quirk found: bare `page.pdf()` renders screen styles), first production build+preview chunk-failure parity probe (target 2 — confirmed), first deep-link-parity-lane descent × legacy-redirect-with-query × mid-session version toggle (target 3 — Maneuvers2024/Backgrounds2024/AbilityScores all pass), EmptyFilterState × print × zero-match-deep-link pairings (target 4 — 1 bug filed), command palette × non-palette-lane deep links (target 5 — works; ordering observation), URL params × corrupted localStorage (target 6 — sanitize repair + URL precedence + clamp all behave), and the `?name=` 51+-char candidate (target 7 — confirmed, backlog). Also descended: feats-lane silent empty state (bug filed), extreme monster filter combos, bottom-of-list deep-link ceiling, version-toggle-mid-hidden-notice. 2 bug files, 3 backlog entries.

## Priority Targets (deepen first)

Seeds for the next `e2e-explore` cycle:

1. **Fix verification for the two open bugs**: `bug-print-state-notice-buttons-leak.md` and `bug-feats-lane-silent-empty-state.md` — re-probe both surfaces after fixes (print emulation recipe + feats zero-match recipe below).
2. **Backlog implementations to verify**: `?name=` URL-param clamp/boundary alignment; command-palette relevance ranking; hidden-notice × empty-state double affordance (see Improvement backlog).
3. **Unpaired surface × probe-class tuples still open**: locations map overlay (`cover-overlay`) × print emulation; races subraces × deep-link; equipment/magic-items filters × corrupted-storage probes (run 6 only did spells); monster-lore group expansion × deep link (fixed in a prior run — archive claim stale, re-verify); two-tab version divergence (prior-run coverage, archive stale); reload during lazy-chunk load (never attempted).
4. **Clipboard-permission variance** *(carried — unverified)*: non-secure-context denial paths remain unverifiable in the headless profile; only re-probe if a new denial surface appears.
5. **Deployed-site cross-check** *(not attempted this run)*: local prod build verified; the GitHub Pages deployment was not compared — do a read-only diff if a production-only symptom appears.

## Depth Seeds (claims to beat)

- Deep-link landing is lane-uniform at `rect.top === 61` — run 6 re-confirmed on Maneuvers2024 (61), Backgrounds2024 (61), AbilityScores (61), spells palette-landing (61). The documented `maxScrollY` ceiling re-confirmed on `trip-attack` (last of 20 maneuvers): lands at top=402 with scrollY pinned at max — physics, card correctly `.active`. Beat it by finding a lane where the ceiling produces a WRONG target, not just a capped one.
- `sanitizeFilter` type-repair × URL params: run 6 verified repair-with-warn, URL precedence over corrupt persisted values, and the level-clamp passthrough on spells. Untested on equipment/magic-items/monsters filter keys.
- Error states distinct from empty states on the four filter lanes — run 6 did not re-probe fetch failures; the playbook recipes remain the guide.
- Print hides navbar/forms/card controls — run 6 verified with REAL PDFs (spells 25pp, monsters 40pp: zero chrome/control leakage, page breaks between entries). The remaining leak class (notice/empty-state buttons) is filed as a bug.

## Coverage

| Lane | Depth | Verified | Key source paths | Notes |
|---|---|---|---|---|
| Spells | deep | 2026-12-10 | src/components/spells/, src/hooks/useSpellFilter.js, useSpellPersistence.js, src/utils/filterUrl.js | Cold deep link × zero-match filter (hidden notice AND empty state both render — backlog); URL params × corrupted filter (repair+precedence+clamp OK); `?name=` 60-char URL bypass (alert+empty state, PERSISTS to filter key); 49/50 validation boundary mismatch; real-PDF print clean; palette landing at 61; default-filter load passed the >300-card gate under 2024 |
| Monster search | deep | 2026-12-10 | src/components/monsters/, src/hooks/useMonsterFilter.js | Extreme combos: CR20–30 × Huge × Dragon = 5; +bookmarked-only = 0 with empty state; xpMin 999999 = 0 with empty state; zero console errors; real-PDF print clean (40pp) |
| Monster lore | shallow | 2026-12-10 (smoke) | src/components/monsters/ (lore components) | 13 type groups render; no detailed probe this run |
| Magic items | shallow | 2026-12-10 (smoke) | src/components/magic-items/ | 415 cards render |
| Equipment | shallow | 2026-12-10 (smoke) | src/components/equipment-items/ | 289 cards render (known 289/290 version-gating quirk) |
| Rules general | shallow | 2026-12-10 (smoke) | src/components/rules/RulesSearch.jsx | 54 rule sections render |
| Ability scores | deep | 2026-12-10 | src/components/rules/AbilityScores.jsx, AbilityScore.jsx | Cold `?index=str` lands 61 + active; garbage index (`strength`) silent no-op; 5e-only notice under 2024, absent under 5e; index is the ABBREVIATION (str/dex/…) |
| Conditions | shallow | 2026-12-10 (smoke) | src/components/rules/ | 15 cards under 2024 (14 untagged + 2024 Exhaustion — consistent with data) |
| Feats | deep | 2026-12-10 | src/components/rules/Feats.jsx, src/components/2024/feats/ | 71 cards under 2024; SILENT empty list on zero-match — bug filed; persisted `name:"All"` is not a wildcard (no 2024 feat name contains "all") and renders silently empty |
| Races | shallow | 2026-12-10 (smoke) | src/components/rules/Races.jsx | 10 races under 2024 |
| Player classes | shallow | 2026-12-10 (smoke) | src/components/rules/player-classes/ | 12 cards render |
| Fighting styles | shallow | 2026-12-10 (smoke) | src/components/rules/ | 13 items render |
| Wild magic surge | shallow | 2026-12-10 (smoke) | src/components/rules/ | 26 elements (25 rows + header row) |
| Backgrounds 2024 | deep | 2026-12-10 | src/components/2024/rules/Backgrounds2024.jsx | Legacy redirect `/2024/backgrounds?index=` preserves query; cold `charlatan` lands 61 + active; 2024-only notice under 5e (text-only, no switch button — by design); `27892ec` parity claim verified |
| Weapon mastery 2024 | shallow | 2026-12-10 (smoke) | src/components/2024/rules/ | 8 `.weapon-mastery-item` entries (Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex), flat list, no `.card`; 2024-only notice under 5e |
| Maneuvers 2024 | deep | 2026-12-10 | src/components/2024/rules/maneuvers/ | Legacy redirect with query; cold `disarming-attack` lands 61 + active; expand→URL write / collapse→clear; version toggle mid-URL keeps card active + notice + URL; `trip-attack` bottom-of-list ceiling is physics; prod chunk-failure parity verified |
| Locations | shallow | 2026-12-10 (smoke) | src/components/Locations.jsx | 10 cards render; map overlay not probed this run |
| Version toggle | deep | 2026-12-10 | src/context/RuleVersionContext.jsx, src/components/NavTop.jsx | Mid-deep-link toggle preserves URL + active state + per-version notices; nav hides 2024 lanes under 5e; hidden-target notice is version-scoped (5e clean filter resolves a target hidden by the 2024 filter — correct separation, not a bug) |
| Command palette | deep | 2026-12-10 | src/components/common/ (CommandPalette) | Ctrl+K from a non-palette lane → `?index=` navigation + expand at 61; "No matches" empty state; results are DATA-ORDER not relevance ("fireball" → Delayed Blast Fireball first, Enter-selects it) — backlog |
| Deep links / legacy redirects | deep | 2026-12-10 | src/App.jsx (LegacyRedirect), src/utils/filterUrl.js | `/2024/{maneuvers,backgrounds}?index=` preserve the query (`253ae73` verified); garbage `?index=` silent no-op on all three parity lanes |
| Persistence / corrupted storage | deep | 2026-12-10 | src/utils/localStorage.js (sanitizeFilter) | Wrong-typed fields repaired to defaults with console.warn + mount-time rewrite; URL params take precedence over corrupt persisted filters; inverted non-zero level range passes through (documented clamp semantics) |
| Production build parity | deep | 2026-12-10 | vite build + preview (:4173) | Blocked hashed chunk → ErrorBoundary + Try again; after unroute, Try again reloads and recovers (20 cards) — parity with the dev-mode fix confirmed |
| Print layout | deep | 2026-12-10 | src/styles/print.css | REAL PDFs: spells 25pp / monsters 40pp, zero navbar/form/control leakage, page breaks land between entries; harness quirk — bare `page.pdf()` renders SCREEN styles, `emulateMedia('print')` required; notice/empty-state buttons leak — bug filed |

## Blocked / not verified

- Clipboard-permission variance in non-secure contexts — still unverifiable in the headless profile (carried).
- Magic-items "varies"/compound rarity values (14 items): excluded from rarity buckets by exact-match design; whether they SHOULD be filterable is an upstream data-normalization question.
- Command palette × diacritics/soft hyphens — vacuous: all four palette datasets are pure-ASCII names (playbook data quirk).
- Reload during lazy-chunk load — not attempted this run.
- Two-tab version divergence — not re-probed this run (prior-run coverage; archive claims stale).
- Deployed GitHub Pages site — not compared this run (local prod build is the parity reference).

## Improvement backlog

_(live open-items list; `e2e-implement-improvements` removes bullets once resolved. NOT bug files.)_

- **2026-12-10**: `?name=` URL param bypasses the filter input's `maxlength=50` — a 60-char param loads into the input, shows the "Name should be less than 50 characters" alert + empty state (graceful, no crash), and PERSISTS to the lane's filter key, so the next bare visit also shows the alert until the user resets. Related boundary mismatch: `maxlength=50` permits typing exactly 50 chars while validation requires <50 (alert fires at 50, not 49). Suggested: clamp/validate URL name params at load (`src/utils/filterUrl.js` / `SpellFilter.jsx`) and align `maxlength` with the validation bound.
- **2026-12-10**: Command palette has no relevance ranking — searching "fireball" puts "Delayed Blast Fireball" (data order) first and keyboard-selects it, so Enter picks the non-exact match over "Fireball". Suggested: exact/prefix-match boost in result sorting (CommandPalette component).
- **2026-12-10**: When a deep-link target is hidden by filters that also produce zero matches, BOTH `DeepLinkHiddenNotice` ("Reveal resets them") and `EmptyFilterState` ("Reset filters") render — two competing reset affordances for the same situation. Suggested: suppress `EmptyFilterState` while the hidden-target notice shows (lane components: `Spells.jsx` et al.).