# dnd-tools — App Exploration Map

> **FRESHLY FOLDED 2026-12-10** (runs 1–5 archived to `docs/app-exploration-archive-2026-12-10.md`). ⚠️ Per-section details from the archive are STALE working memory, not live claims — **re-derive everything live**; trust the archive only for what to probe next, never for what the app currently does. Since the fold, 5 improvement commits landed (theme-param consumption `9701064`, empty-state parity `e915513`, deep-link parity `27892ec`, URL level-clamp `39228a3`, print card-controls `1c3277a`) — the archived rows describing those areas' OLD behavior are obsolete by construction.

**Run header — (fill on next run: date, run N, novelty claim or explicit floor-exhaustion note).**

## Priority Targets (deepen first)

Seeds for the next `e2e-explore` cycle — every one is an unverified carry-over or an unpaired surface × probe-class tuple from the folded map:

1. **Real PDF output** *(carried — unverified since runs 1–5)*: computed print styles are verified across lanes (incl. the new card-control hide rule `1c3277a`), but NO actual PDF file / physical page-break inspection has ever run. Generate a real PDF (e.g. Playwright `pdf()` or print-to-PDF) for spells + monsters and inspect page breaks, header/footer chrome, and the new empty `.form-check`-free cards.
2. **Production chunk-failure parity** *(carried — unverified)*: chunk-block probes used dev-mode Vite module URLs only; the prod equivalent (hashed chunk JS 404 after deploy) is inferred from the same React.lazy mechanism, never probed. Probe against a local `npm run build && npm run preview` (base path `/dnd-tools/`) with a blocked chunk request.
3. **Newly-wired deep-link lanes × version toggle mid-URL**: Backgrounds2024/AbilityScores/Maneuvers2024 gained `?index=` read + expand→URL write on 2026-12-10 (`27892ec`) — never probed under a mid-session version toggle, with a persisted sibling-version filter, or via the legacy `/2024/*` redirect carrying the query. Beat the parity claim with combined-state probes.
4. **EmptyFilterState × print + error × deep-link interactions**: the shared empty state (`e915513`) has only been probed at genuine zero-match. Untested pairings: empty state under print emulation (does "Reset filters" print? it's a `.card`-external button — check), zero-match + `?index=` deep link (notice vs empty-state precedence), zero-match persisted across reload with a stale key.
5. **Command palette × deep links into non-palette lanes**: the palette indexes spells/monsters/magic-items/equipment only. Probe: does a palette-adjacent surface (or a hand-built URL) deep-linking into Backgrounds/Maneuvers/AbilityScores interact correctly with the palette's `?index=` write convention (basename, replace vs push)?
6. **URL-param lanes × corrupted localStorage**: `paramsToFilter` gained the level-clamp (`39228a3`) and `?theme=` is now consumed (`9701064`) — probe URL params OVER corrupted persisted filters (URL precedence, clamp × sanitizeFilter repair interplay, `?theme=` × corrupt stored theme).
7. **Candidate backlog seed (found 2026-12-10, unfixed)**: `?name=<51+ chars>` via URL bypasses the filter input's `maxLength=50` (renders the "Name should be less than 50 characters" alert; graceful, no crash). Verify live and, if it holds, file it as a backlog bullet.
8. **Clipboard-permission variance** *(carried — untested)*: non-secure-context denial paths remain unverifiable in the headless profile; only re-probe if a new denial surface appears.

## Depth Seeds (claims to beat)

The folded map's deepest verified claims — a fresh run should attempt to BREAK these rather than re-confirm them:

- Deep-link landing is lane-uniform at `rect.top === 61` on every card-bearing lane (now including the three newly wired ones) — probe targets near list bottoms and tall viewports (the documented `maxScrollY` ceiling pitfall) and long-list scroll races.
- `sanitizeFilter` repairs wrong-typed persisted fields with warn + mount-time rewrite — probe type repair × URL params × the new clamp together.
- Error states are distinct from empty states on all four filter lanes (`e888c5c` + `e915513`) — probe error × retry × deep-link, and the STILL-unwired remaining lanes' fetch failures for the parity gap that remains there.
- Print hides navbar/forms/chrome/card controls — beat it with real PDF inspection (target 1).

## Coverage

_(fresh table — re-derive each lane live on the next run; depth legend and "Verified" column semantics per the archived map.)_

| Lane | Depth | Verified | Key source paths | Notes |
|---|---|---|---|---|
| _(to be filled by next `e2e-explore` run)_ | | | | |

## Blocked / not verified

- Real PDF rendering — carried as Priority Target 1.
- Production chunk-failure parity — carried as Priority Target 2.
- Clipboard-permission variance in non-secure contexts — carried as Priority Target 8.
- Magic-items "varies"/compound rarity values (14 items): excluded from every rarity bucket by exact-match design; whether they SHOULD be filterable is an upstream data-normalization question.

## Improvement backlog

_(live open-items list; `e2e-implement-improvements` removes bullets once resolved. NOT bug files.)_
