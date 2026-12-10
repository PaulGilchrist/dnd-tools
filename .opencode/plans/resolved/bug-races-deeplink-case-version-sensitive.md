# bug-races-deeplink-case-version-sensitive

### Summary
`/rules/races` deep links (`?index=`) resolve case-sensitively and version-sensitively on both rule versions, so (a) a lowercase index — the app-wide deep-link convention and the lane's own DOM card id under 2024 — silently fails under 2024, and (b) the `?index=` value the 2024 lane itself writes on click (`?index=Dragonborn`, the raw display name) silently fails under 5e, including after a live rule-version toggle where the target race exists in both versions.

### Steps to reproduce
1. Fresh profile or `localStorage.ruleVersion='2024'` + full reload. Navigate to `http://localhost:5173/dnd-tools/rules/races?index=aasimar` (lowercase — the slug the 2024 card's own DOM `id` carries).
2. Observe: 10 race cards render, none expanded (`document.querySelector('.card.active')` is null), no notice, no scroll, zero console output — the target `Aasimar` exists and is reachable by click.
3. Control A (exact case works): `http://localhost:5173/dnd-tools/rules/races?index=Aasimar` under 2024 → card expands, `rect.top === 61`.
4. Control B (lowercase works under 5e): switch to 5e, `http://localhost:5173/dnd-tools/rules/races?index=dragonborn` → expands, top 61.
5. App-generated-URL failure: under 2024, click the Dragonborn card header — the app writes `?index=Dragonborn` (title case, from `race.name`). Now click the nav **5e** version button (live toggle, no reload) while still on that URL. The list swaps to the 5e races (Dragonborn exists in both), but nothing expands and the page does not scroll (`activeId: null`, `scrollY: 0`) — even though `?index=dragonborn` (step 4) expands it.
6. Also verified: cold-load `?index=Dragonborn` under 5e → no expansion (5e branch matches `r.index === shownCard`; `'dragonborn' !== 'Dragonborn'`).

All steps verified live 2026-12-10 against the local dev server.

### Expected behavior
Deep-link resolution should be case-insensitive and stable across the version toggle for races present in both versions, matching (a) the app-wide lowercase-hyphenated index convention used by spells/monsters/magic-items/equipment, (b) the sibling 2024 feats lane, which slugifies BOTH sides (`normaliseIndexParam` + `slugify(feat.name)` in `src/components/rules/Feats.jsx`), and (c) the 2024 races lane's own DOM ids, which are slugified lowercase (`id="aasimar"`). An app-generated URL should round-trip: toggling versions (or reloading) with `?index=Dragonborn` should re-expand the same race.

### Actual behavior
Silent no-op in both mismatch directions (lowercase-under-2024, title-case-under-5e). No notice of any kind, no console output.

### Likely location
Confident: `src/components/rules/Races.jsx` — the deep-link effect and the `expand` prop compare `shownCard` against `r.name` (2024) or `r.index` (5e) with raw string equality, while `shownCard` is only whitespace-normalized (`.replace(/[\s+]/g, '-')`). The 2024 card id comes from `slugifyRaceName(race.name)` (`src/components/2024/rules/races/RaceItem2024.jsx`, util in `src/utils/raceUtils.js`), and `src/utils/slug.js` already exports `slugify`/`normaliseIndexParam` used by Feats.jsx for exactly this problem. Not an upstream data issue for the case bug (though the known "2024 races lack an `index` field" upstream gap remains separate — cross-version links like `?index=half-elf` under 2024 can never resolve until upstream adds indices).

### Suggested fix
Mirror Feats.jsx: compute `const shownSlug = normaliseIndexParam(searchParams.get('index') || '')` and compare against `slugifyRaceName(race.name)` (2024) / `slugify(race.index)` (5e) in both the scroll effect and the `expand` prop; make `expandCard`/`scrollIntoView` target the slug consistently (note the 2024 wrapper div currently carries the raw name as its id while the inner card carries the slug — consider dropping the wrapper id, per the duplicate-id cleanup pattern in `d83b305`, since the 5e branch currently duplicates `id` between wrapper and card 10×).

### Severity
Minor UX issue. All content remains reachable by clicking; only deep links / shared URLs / post-toggle state fail, and they fail silently. But the failure breaks the app's own shareable-link convention and round-trips an app-generated URL, which is the exact class of defect the deep-link system exists to prevent.

## Resolution

**FIXED 2026-12-10.** The "Likely location" diagnosis was confirmed against the code: `src/components/rules/Races.jsx` compared the whitespace-only-normalised `shownCard` against the RAW `r.name` (2024) / `r.index` (5e) in both the scroll effect and the `expand` prop, and `expandCard` wrote the raw 2024 display name (`race.name`) into `?index=`. Not a data problem for the reported behavior: all ten 2024 names slugify cleanly (single words) and all ten 5e indices are already lowercase slugs, so slugifying both sides resolves every reported symptom. (The separate known upstream gap — `2024/races.json` has no `index` field, so cross-version index-shaped links like `?index=half-elf` can never resolve under 2024 — remains upstream, unchanged by this fix.)

### What changed
- `src/components/rules/Races.jsx` — mirrored the established `Feats.jsx` pattern:
  - `shownCard` now derives via `normaliseIndexParam` (from `src/utils/slug.js`) instead of `.replace(/[\s+]/g, '-')`.
  - The scroll effect's `find` compares `slugifyRaceName(r.name)` (2024) / `slugify(r.index)` (5e) against `shownCard`, and scrolls to the slug (which is the case the real card ids carry in both branches).
  - The render map computes a per-race `raceId` slug and passes it as the `expand` comparison value and to `expandCard`, so clicking writes `?index=<slug>` (lowercase) and the URL round-trips across reloads and live version toggles.
  - Deliberately NOT changed (backlog, per scope): the duplicate 5e wrapper ids (`Races.jsx` wrapper `id={key}` vs `RaceItem.jsx` card `id={race.index}`) and the 2024 wrapper's raw-name id — the wrapper ids were left exactly as they were; only the slug used for expand/URL/scroll changed.
  - Dual-ruleset check: `RaceItem2024.jsx` already keyed its card id on `slugifyRaceName(race.name)` (no change needed); `src/components/2024/rules/races/Races2024.jsx` is the routed-unreachable orphan — untouched. The shared `scrollIntoView` util and the `useVersionGatedDeepLinkTarget`/`useHiddenDeepLinkTarget` hooks needed no changes (the defect was this lane's comparison, not the shared util). No other lane compares raw display names for deep links (`EquipmentItems.jsx` matches real data `index` fields, which are lowercase — app-generated URLs round-trip there).
- `src/components/rules/Races.deepLink.test.jsx` (new) — 7 regression tests locking the exact broken behavior: lowercase `?index=` expands under 2024 (with `scrollIntoView('aasimar')`), title-case params resolve under both versions, expanding under 2024 writes the slug (`?index=dragonborn`, not `?index=Dragonborn`), `?index=Dragonborn` resolves under BOTH rule versions (unmount + fresh render mirrors the app's version-change remount), collapse clears the param, and a non-matching param expands/scrolls nothing. Mocks follow the playbook: `...actual` spread for `utils/localStorage` (no invented key values), mocked cards expose the `expand` prop via `data-expand`.

### Verification
- Live repro re-run (Playwright, dev server): step 1 `?index=aasimar` under 2024 → `.card.active` = `aasimar`, `rect.top` 61.09 (was: silent no-op); Control A `?index=Aasimar` under 2024 → still expands at 61.09; Control B `?index=dragonborn` under 5e → still expands at 61.09; step 5: clicking Dragonborn under 2024 now writes `?index=dragonborn`, and the live 5e nav toggle expands it at top 61.09 (was: `activeCardId: null`, `scrollY: 0`); step 6: cold-load legacy `?index=Dragonborn` under 5e → expands at 61.09 (was: no-op). Second click collapses and clears the param; zero console errors.
- Tests: `npx vitest run src/components/rules/Races.deepLink.test.jsx` → 7/7 pass; `npx vitest run src/components/rules/` → 39 files / 311 tests pass (incl. the pre-existing `Races.test.jsx`); full suite `npx vitest run` → 2032 pass; `npm run lint` → zero errors, zero warnings.
- `git status --porcelain public/data/` → clean. localStorage restored to the exact pre-probe 6-key snapshot (`ruleVersion='2024'` restored; probing-created `racesFilter`/`racesFilter2024` deleted; zero mismatches/extras/missing).

Note for the backlog owner: the pre-existing `Races.test.jsx` still uses a full-replacement `utils/localStorage` mock with an invented `RACES_FILTER: 'races-filter'` key (the anti-pattern the playbook flags). It passes and asserts no key strings, so it was left alone here; worth upgrading to the `...actual` spread pattern in a future sweep.