# Skill: architecture

> Loaded as project instructions via root `.opencode.json`. Last rebuilt 2026-12-13 from a four-segment live source scan — full detail in `docs/architecture.md`; agent law in `AGENTS.md`; durable mechanics in `docs/test-setup-playbook.md`.

## Project Overview

D&D Tools is a **client-side SPA** (no backend, no server, no API) providing searchable, filterable, bookmarkable D&D reference content — spells, monsters, magic items, equipment, rules, locations — across both the **5e (2014)** and **2024 (Essentials)** rule sets. Deployed as static files on GitHub Pages at the `/dnd-tools/` subpath (the prefix applies in dev too). Game data is static JSON in `public/data/`, synced one-way from the sibling repo `../dnd-campaign-suite` (authoritative upstream). User state (filters, bookmarks, known/prepared spells, rule version, theme, dice-sound pref) persists in `localStorage`.

## Stack

React 19.3 · React Router DOM 7.18 · Bootstrap 5.3 · Vite 8.4 · Vitest 5.1 · DOMPurify 3.5 · three.js 0.187 (dice roller) · Font Awesome 7.3. JavaScript/JSX only (no TypeScript). 7 runtime + 17 dev dependencies.

## Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Vite dev server — app at `http://localhost:5173/dnd-tools/` |
| `npm run build` / `npm run preview` | Production build (`dist/`) / preview it |
| `npm run test` / `test:run` / `test:coverage` | Vitest (watch / single run / v8 coverage) |
| `npm run lint` | ESLint (flat config) |
| `npm run sync-data` / `sync-data:check` | One-way data sync from dnd-campaign-suite / drift check (exit 1 on drift) |
| `npm run check-data` / `check-data:strict` | Field-registry coverage report / fail on unaccounted-or-stale |
| `npm run check-data-quality` | 19-rule data linter → `docs/data-quality-report.md` (always exits 0 by design) |
| `npm run deploy` | `gh-pages -d dist` — MANUAL; there is no CI |

Always run `npm run lint` and `npm run test:run` after changes (the test run includes the sync-drift gate via `src/utils/syncDrift.test.js`).

## Directory Structure (key paths)

```
src/
  main.jsx              → StrictMode > ThemeProvider > App; CSS order: bootstrap → FA → theme.css → index.css → print.css
  App.jsx               → 34 routes: 17 lazy pages + 16 LegacyRedirect + NotFound; RuleVersionProvider +
                          BrowserRouter(basename); chrome: NavTop, ErrorBoundary>Suspense>Routes, BackToTop,
                          DiceRoller, CommandPalette (mounted only while open); Cmd/Ctrl+K listener
  config/navRoutes.js   → declarative nav (4 links + 2 dropdowns); 3 items requiredVersion:'2024'
  context/
    RuleVersionContext  → 5e/2024 toggle (raw-string key, boot warn-gate, versionSwitch {from,to,via} signal,
                          cross-tab adoption, scroll-restore capture — yields to ?index= URLs)
    ThemeContext        → dark/light (resolveTheme SSOT in utils/theme.js, mirrored by index.html boot script;
                          ?theme= one-shot consumption; shares the raw `theme` key with dnd-campaign-suite)
  data/
    dataService.js      → barrel; dataServiceCore.js → fetchAndCache (dedup, failures never cached);
    dataServiceHooks.js → useDataCache {data,loading,error,retry} + 23 named dataset hooks;
    dataServiceUtils.js → dataCache/loadingPromises, getBaseUrl, sort, __clearCache
  hooks/                → 15 modules: useRouteInfo, useVersionedData (+config), useSearchIndex (12 datasets,
                          MAX_RESULTS 50), useMonsterFilter, useSpellFilter (PURE PREDICATE — no hook inside),
                          useBookmarks, useMonsterBookmarks, useSpellPersistence, useHiddenDeepLinkTarget (6 lanes),
                          useVersionGatedDeepLinkTarget (4), useUrlFilterReapply (4), useEscapeClose,
                          useOverlayDialog, useCopyLink, usePlayerClassLogic
  utils/                → 36 modules: localStorage.js (15 LOCAL_STORAGE_KEYS + 11 helpers), htmlUtils.js
                          (DOMPurify 26-tag/8-attr allowlist, 28 importers), cardToggleProps.js (18 importers),
                          slug.js (10), filter-URL family (filterUrl + laneFilterUrl factory + 3 lane modules +
                          bookmarkedFilter + filterName MAX_NAME_LENGTH=49 + filterDefaults + cardIndexParams),
                          vocabulary *FilterOptions.js modules, monster domain (Utils/Grouping/Irv/ActionDetails/
                          ActionFormat), spellUtils, raceUtils, classUtils, abilityNames, htmlEntityDecode,
                          smartQuoteFold, scrollBehavior/scrollRestore, field pipeline (Formatters/Renderers/
                          Coverage + field-configs/ registry: DATA_FILE_REGISTRY 23 entries, offline-only consumers)
  components/           → 126 non-test JSX + 30 CSS + 189 co-located tests
    common/             → chrome/state primitives (StateMessage, EmptyFilterState, FilterResetControl,
                          FilterShareRow), 4 notices, card families (Monster*/Spell*/MagicItem*), FieldInfo*
    adapters/           → normalizeMonster2024 / normalizeSpell5e+2024 / normalizeMagicItem (+barrel)
    dice-roller/        → DiceRoller tray + lazy DiceStage + diceScene (three.js) / diceUtils / diceAudio
    spells/ monsters/ magic-items/ equipment-items/ rules/(+player-classes/) 2024/(+feats, monsters, races…)
scripts/                → sync-data.mjs (MANIFEST 18 = 11×5e + 7×2024), check-data-coverage.mjs,
                          check-data-quality.mjs, generate-creatures*.py (authoring only)
public/                 → data/ (29 JSON: 23 runtime-consumed + 6 orphans; 2024/ subdir of 7), images/ (643 jpg,
                          unhashed), models/dice/ (6 GLB + dice-faces.json), audio/dice/ (6 mp3), 404.html
```

## Data Layer

- **Static JSON:** `public/data/*.json` (22 files) + `public/data/2024/*.json` (7). MANIFEST-synced from upstream: 18 files. **dnd-tools-owned (NOT synced, locally editable):** `monster-types.json`, `monster-subtypes.json` (subtypes carries `\u` escapes — edit surgically), plus `locations.json`, `rules.json`, `weapon-properties.json` (registry-only, not in MANIFEST). **6 orphan datasets** (actions, alignments, environments, languages, passive-skills, resistances-immunities) are referenced by nothing.
- **In-memory session cache:** `dataCache` + `loadingPromises` dedup; refetched on every reload; no offline/service-worker support.
- **Data flow:** lane → data hook (`useSpells()`, `useVersionedData(entity)`, …) → `useDataCache` → `fetchAndCache(key,url)` → adapters normalize version shapes → render through DOMPurify (`htmlUtils`).
- **Persistence:** filters/bookmarks/known-prepared in `localStorage`; version-suffixed keys ONLY for versioned entities (`spellFilter2024`, `spellsKnown2024`, `featFilter2024`, …); monsters/magic-items/equipment/maneuvers use unsuffixed shared keys. Corrupt values: warn + fallback, never error.

## Dual Ruleset (5e + 2024)

- **Versioned entities (4):** spells, classes, feats, races — separate JSON per version via `useVersionedData` + suffixed storage keys.
- **Consolidated datasets:** monsters (+types/subtypes), magic items, equipment (render-time `rules`-tag filter; Tools exempt). Consolidated lanes render **2024-named components for BOTH versions** — the `2024/` prefix names the dataset shape, NOT a gate.
- **Version switching is live (no reload):** nav re-filters (`requiredVersion`), ErrorBoundary catcher is keyed on ruleVersion, `LegacyRedirect` routes auto-switch for `/2024/*` sources, cross-tab storage events adopt, and the `versionSwitch` signal drives the spells fresh-filter hint.
- **2024-only lanes:** Backgrounds, Weapon Mastery, Maneuvers (nav-gated). **5e-content pages** (notice under 2024): Fighting Styles, Wild Magic Surge, Ability Scores.
- **Known drift:** 2024 classes cached under TWO keys (`playerClasses2024` vs `classes2024`) for the same file.

## Routing

- 34 `<Route>` elements in `App.jsx`: 17 lazy pages, 16 `LegacyRedirect`s (query-preserving; `/2024/*` auto-switch version), 1 `NotFound`. Root `/` → `/spells`.
- GitHub Pages SPA routing: `public/404.html` → `sessionStorage.redirect` → root-document restore script; pre-paint theme boot reads the redirect target's `?theme=`.
- `basename` = `getBaseUrl()` (`/dnd-tools/` in dev AND prod). Every lane resolves `?index=` deep links (expand + 61px-offset scroll with in-view guard); the 4 filter lanes serialize filters to URL params (Copy link) and re-apply on Back/Forward.

## Constraints

- **No backend / no CI / no git hooks** — lint, tests, and deploys are manual.
- **Session-scoped cache;** PWA manifest = installable, NOT offline.
- **ESLint caps are law:** `max-lines: 300`, `max-lines-per-function: 200` (tests exempt); several files sit within ~20 lines of the cap — split or extract helpers BEFORE adding.
- **React 19 StrictMode is ON** — double-invoked effects are the dev contract; ×2 warn counts are expected.
- **No TypeScript** — shape contracts live in adapters, the field-config registry, and tests.
- **643 unhashed images** ship with every deploy; image filename collisions would serve stale content.
- **localStorage:** persistent, QA-shared profile — snapshot/restore exactly the keys you touch; never `clear()`.

## Key Patterns

1. **Feature-based organization** — domain folders; lanes own page + filter + cards.
2. **Adapter normalization** — three normalizers; UI works with one shape per family.
3. **Hook-based logic** — data/filter/persistence/deep-link/overlay logic in hooks; lanes stay thin.
4. **Lane-parity contracts** — URL-first filter load, sanitize, persist, one-reset-per-screen, share-serialize, Back/Forward re-apply; uniform hidden/version-gated deep-link notices.
5. **Card contracts** — `cardToggleProps` header spread (18 components), controlled `expand`/`onExpand`, `useOverlayDialog` for full-screen overlays, `no-print` classes.
6. **Config-driven field rendering** — DATA_FILE_REGISTRY (23 entries) + `fieldRenderers`/`fieldFormatters`; registry is offline-checker-only.
7. **Lazy chrome** — palette index and dice 3D stack load on first use; all routes code-split.
8. **Locked budgets** — z-index bands (content ≤1001 < dice 1010 < navbar 1030 < modals 1050+ < cover 1100 < palette 2000) and print rules, both source-level test-locked.
9. **Hermetic QA** — co-located contract tests (`@maintained-by-ai` headers), data-integrity gates, sync-drift test inside `test:run`.

## ESLint Rules (key ones)

- `no-unused-vars`: ignores `^[A-Z_]` (constants, components)
- `no-console`: allows `warn` and `error` only (warn = sanctioned read-guard level)
- `prefer-const`, `react/no-array-index-key`; `react/prop-types` off
- **caps:** `max-lines: 300`, `max-lines-per-function: 200` (off for `*.test.*`/`*.spec.*`)

## Guidance

- Before QA/exploration, read `docs/app-exploration.md` (live map) and `docs/test-setup-playbook.md` (recipes/selectors/pitfalls). `AGENTS.md` carries the project law (data authority, git permissions, conventions).
- Always check `RuleVersionContext` before accessing versioned data; use the existing data hooks — never raw fetch calls.
- New localStorage keys register in `localStorage.js`; version-suffix only versioned entities.
- New routes: lazy-load in `App.jsx` + register in `navRoutes.js` (+ `requiredVersion` when gated); keep legacy URLs alive via `LegacyRedirect`.
- New data surfaces extend `field-configs/` (registry), not hand-rolled markup.
- Data defects: fix UPSTREAM in dnd-campaign-suite to closure (fix → commit there → `sync-data` + `sync-data:check` → commit here → record Resolution); never hand-edit synced `public/data/` files; `monster-types/subtypes.json` are the local-editable exception.
- Watch the 300/200 line caps; module-level helper extraction is the established escape hatch.
