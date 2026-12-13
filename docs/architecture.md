# D&D Tools — Architecture Document

> **Generated:** 2026-12-13 (full regeneration; replaces the 2026-12-09 auto-generated version, which replaced the 2026-05-07 hand-written version)
> **Repository:** https://github.com/PaulGilchrist/dnd-tools
> **Tech Stack:** React 19.3 · React Router DOM 7.18 · Bootstrap 5.3 · Vite 8.4 · Vitest 5.1 · DOMPurify 3.5 · three.js 0.187 · Font Awesome 7.3. JavaScript/JSX only (no TypeScript).
> **Companion docs:** `AGENTS.md` (agent instructions), `docs/test-setup-playbook.md` (durable mechanics/selectors/pitfalls), `docs/project-stats.md` (deterministic counts), `docs/app-exploration.md` (live QA map).

---

## 1. High-Level Overview

D&D Tools is a client-side single-page application (SPA) providing searchable, filterable, bookmarkable reference access to Dungeons & Dragons content — spells, monsters, magic items, equipment, rules, and locations — across both the **5e (2014)** and **2024 (Essentials)** rule sets. There is **no backend**: every byte ships as static files on GitHub Pages under the `/dnd-tools/` subpath (the prefix applies in dev too).

**Key characteristics:**

- **Rule-version aware:** a persisted 5e/2024 toggle (`RuleVersionContext`) gates navigation, resolves data sources, and drives cross-tab sync. Legacy `/2024/...` URLs auto-switch the version via redirect routes.
- **Data-driven:** UI renders from static JSON in `public/data/`, **synced one-way from dnd-campaign-suite** (authoritative upstream) via `scripts/sync-data.mjs` (18-file MANIFEST = 11 × 5e + 7 × 2024). A declarative field-config registry (`src/utils/field-configs/`, 23 entries) declares which data fields the UI may display; offline checkers enforce coverage and quality.
- **Session-scoped caching:** JSON is fetched once per page load into an in-memory dedup cache (`fetchAndCache`); reloads refetch. No service worker — the PWA manifest makes the app installable but NOT offline-capable.
- **User persistence:** filters, bookmarks, and known/prepared spell lists live in `localStorage` (15 registered base keys, version-suffixed for versioned entities); corrupted values are tolerated with warn-level read guards.
- **Shareable deep links:** every list lane resolves `?index=` (expand + scroll with a 61px navbar offset and in-view guard), the four filter lanes serialize filters to URL params with Copy-link buttons, and Back/Forward re-applies filter params.
- **Chrome:** command palette (Cmd/Ctrl+K, 12-dataset lazy index, 50-result cap), always-visible three.js **dice roller** (d4–d20 thrown over page content with Web Audio cues), BackToTop, dark/light **theme** shared with dnd-campaign-suite (`?theme=` param + common `theme` key), and print stylesheets.
- **Heavily test-locked:** 253 co-located test files vs 214 production files (186% test lines / production lines); contract tests pin URL behaviors, persistence models, z-index stacking, data integrity, and sync drift.
- **Manual deployment:** `npm run deploy` (gh-pages). No CI, no git hooks.

**Scale (per `docs/project-stats.md`, 2026-12-13):** 214 production files / 19,473 lines · 253 test files / 36,291 lines · 29 data JSON files / ~152,700 lines · 7 runtime + 17 dev dependencies · 643 monster/location images · 0 TODO/FIXME/HACK markers.

---

## 2. Directory Structure

```
dnd-tools/
├── public/
│   ├── 404.html                     # GH-Pages SPA fallback: stashes pathname+search+hash in sessionStorage.redirect → replace("/dnd-tools/")
│   ├── index scripts live in the built root index.html (theme boot + redirect restore)
│   ├── manifest.webmanifest         # PWA manifest (standalone; no service worker)
│   ├── tools-icon*.png              # favicon / apple-touch / PWA icons
│   ├── icons.svg                    # DEAD asset (zero references)
│   ├── images/                      # 643 .jpg creature/location images (unhashed names = stable URLs)
│   ├── models/dice/                 # 6 GLB dice models + dice-faces.json (face normals/number-up vectors)
│   ├── audio/dice/                  # 6 mp3 cues (throw, clack-1/2/3, thud, settle — Kenney CC0)
│   └── data/
│       ├── *.json                   # 22 files: 16 runtime-consumed 5e/generic + 6 unreferenced legacy orphans
│       └── 2024/                    # 7 files: 2024 rule set (all consumed)
├── src/
│   ├── main.jsx                     # StrictMode > ThemeProvider > App; CSS import order: bootstrap → font-awesome → theme.css → index.css → print.css
│   ├── App.jsx                      # 34 routes (17 lazy pages + 16 LegacyRedirect + NotFound); provider nesting; Cmd/Ctrl+K listener
│   ├── App.css / index.css          # Layout shell + token-consuming rules (+ a11y)
│   ├── config/navRoutes.js          # Declarative nav (4 links + 2 dropdowns; 3 items requiredVersion:'2024')
│   ├── context/
│   │   ├── RuleVersionContext.jsx   # 5e/2024 toggle: boot warn-gate, versionSwitch signal, cross-tab adoption, scroll-restore capture
│   │   └── ThemeContext.jsx         # dark/light: resolveTheme SSOT mirror, ?theme= one-shot consumption, cross-tab adoption
│   ├── styles/theme.css + print.css # ~90 design tokens (ported from dnd-campaign-suite); @media print rules
│   ├── data/                        # dataService.js barrel → Core (fetchAndCache) / Hooks (useDataCache + 23 named) / Utils (cache objects, getBaseUrl, sort) + utils.js (scrollIntoView)
│   ├── hooks/                       # 15 hook modules (data/nav, filtering, persistence, deep-link, overlay/chrome, class logic)
│   ├── utils/                       # 36 modules: localStorage registry, htmlUtils (DOMPurify), filter-URL family,
│   │   │                            # vocabulary options, monster domain, slug, cardToggleProps, field pipeline…
│   │   └── field-configs/           # DATA_FILE_REGISTRY (23 entries) + _exclusions + 10 domain config modules
│   ├── test/setup.js                # Vitest setup (imports @testing-library/jest-dom only)
│   └── components/                  # 126 non-test JSX + 30 CSS + 189 co-located tests
│       ├── NavTop.jsx / Locations.jsx (+CSS)
│       ├── adapters/                # monster / spell / magic-item normalizers + barrel
│       ├── common/                  # 42 comps: chrome, notices, card families, field renderers, state primitives
│       ├── dice-roller/             # DiceRoller + lazy DiceStage + diceScene/diceUtils/diceAudio
│       ├── spells/ monsters/ magic-items/ equipment-items/
│       ├── rules/ (+ rules/player-classes/)
│       └── 2024/ (+ feats/ magic-items/ monsters/ rules/{backgrounds,maneuvers,player-classes,races}/)
├── scripts/
│   ├── sync-data.mjs                # One-way sync (MANIFEST 18; --dry-run/--check; size+SHA-256)
│   ├── check-data-coverage.mjs      # Registry coverage report (--strict exits 1 on unaccounted/stale)
│   ├── check-data-quality.mjs       # 19-rule data linter → docs/data-quality-report.md (always exits 0)
│   └── generate-creatures*.py       # ComfyUI image authoring tools (not app build)
├── .opencode/
│   ├── commands/                    # e2e-explore, e2e-fix-bugs, e2e-implement-improvements, test-maintain, test-bugs-fix, readme
│   ├── plans/                       # README (decisions log) + active plans + resolved/ (54 bug plans) + test-maintain-* workflow files
│   └── skills/architecture/         # Loaded as instructions via root .opencode.json
├── docs/                            # architecture.md (this file), app-exploration(+archives), test-setup-playbook, data-quality-report, project-stats
├── vite.config.js                   # base '/dnd-tools/'; hashed JS, UNHASHED images
├── vitest.config.js                 # jsdom, globals, v8 coverage
├── eslint.config.js                 # flat; max-lines 300 / max-lines-per-function 200 (tests exempt)
└── index.html                       # SPA entry + pre-paint theme boot script + sessionStorage.redirect restore script
```

---

## 3. Module-by-Module Breakdown

### 3.1 Entry Points

**`src/main.jsx`** — imports Bootstrap CSS + bundle JS, Font Awesome, `styles/theme.css`, `index.css`, `styles/print.css` (in that order); renders `<StrictMode><ThemeProvider><App /></ThemeProvider></StrictMode>`. **ThemeProvider lives here; RuleVersionProvider + BrowserRouter live inside App.jsx.** StrictMode is ON — double-invoked effects/initializers are the dev contract (warn-counts ×2 vs ×1 in prod are expected).

**`src/App.jsx`** — provider nesting: `RuleVersionProvider > BrowserRouter(basename=getBaseUrl()||'/') > { NavTop, div.main-content > ErrorBoundary > Suspense("Loading...") > Routes, BackToTop, DiceRoller, [CommandPalette] }`. BackToTop, DiceRoller, and CommandPalette mount **outside** the ErrorBoundary (only routed content is caught). A window keydown listener toggles the palette on Cmd/Ctrl+K; the palette is statically imported but mounted only while open, which keeps its search index lazy.

**Route table — 34 `<Route>` elements: 17 lazy pages + 16 `LegacyRedirect` + 1 `NotFound` catch-all.**

| Real route | Component | Notes |
|---|---|---|
| `/spells` | Spells | versioned dataset via `useVersionedData('spells')` |
| `/monsters/search` | MonsterSearch | consolidated dataset, renders both versions |
| `/monsters/lore` | MonsterLore | type → subtype → monster grouping |
| `/magic-items` | MagicItems | single shared dataset |
| `/equipment-items` | EquipmentItems | one dataset, filtered by item `rules` tag |
| `/rules/general` | Rules | full-text search page |
| `/rules/ability-scores` | AbilityScores | 5e-content page (Only5e notice under 2024) |
| `/rules/classes` | PlayerClasses | version-branched (5e card tree vs 2024 majors tree) |
| `/rules/conditions` | Conditions | item-level version filter |
| `/rules/feats` | Feats | version-branched; versioned filter key |
| `/rules/races` | Races | version-branched; race+subrace deep links |
| `/rules/fighting-styles` | FightingStyles | 5e-content page |
| `/rules/wild-magic-surge` | WildMagicSurge | 5e-content page (links to 2024 sorcerer table) |
| `/locations` | Locations | map-image overlays + print map block |
| `/2024/rules/backgrounds` | Backgrounds2024 | 2024-only |
| `/2024/rules/weapon-mastery` | WeaponMastery2024 | 2024-only |
| `/2024/rules/maneuvers` | Maneuvers2024 | 2024-only |

Redirects (16): version-agnostic `/` → `/spells`, `/monsters` → `/monsters/search`, `/equipment` → `/equipment-items`; short aliases `/2024/{backgrounds,weapon-mastery,maneuvers}` → `/2024/rules/...`; and 10 legacy unified-route redirects (`/2024/spells` → `/spells`, `/2024/monsters/search|lore` → `/monsters/...`, `/2024/magic-items` → `/magic-items`, `/2024/[rules/]classes|races|feats` → `/rules/...`). `LegacyRedirect` preserves the query string across `<Navigate>` and **auto-switches `ruleVersion` only for `/2024/*` sources** (mount effect batched with the navigation).

### 3.2 Routing Layer

**`src/config/navRoutes.js`** — 6 entries: links (Equipment, Locations, Magic Items, Spells) + dropdowns (Monsters: 2 items; Rules: 11 items). Exactly 3 items carry `requiredVersion: '2024'` (Backgrounds, Maneuvers, Weapon Mastery). Font Awesome icon per item.

**`src/hooks/useRouteInfo.js`** — filters dropdown items by active version; derives selected/active-dropdown state from `useLocation()` (`pathname.startsWith`). The only default-export hook in `src/hooks/`.

### 3.3 State Management

**`RuleVersionContext`** — `SUPPORTED_RULE_VERSIONS = ['5e','2024']`; raw-string `ruleVersion` key. Boot gate: unsupported stored value → `'5e'` fallback + `console.warn` naming key/value (no boot repair write — the corrupt key persists until the next real toggle). Exposes `{ ruleVersion, setRuleVersion, versionSwitch }`; **`versionSwitch` is an in-memory `{from, to, via:'nav'|'storage'}` signal** recorded only on real changes, deliberately surviving the keyed ErrorBoundary remount so the incoming lane can decide its fresh-filter hint (via-aware gating). Cross-tab: `storage`-event listener adopts only supported `ruleVersion` values and never writes back (no broadcast loops). The setter also captures `window.scrollY` for `restoreScrollAfterSettle` — restoration is skipped when scrollY ≤ 0 or when `?index=` is present (lane deep-link scroll wins).

**`ThemeContext`** — `SUPPORTED_THEMES = ['light','dark']`; raw-string `theme` key **shared with dnd-campaign-suite**. Resolution single-sourced in `src/utils/theme.js` `resolveTheme(search, stored)` (`?theme=` param → stored exact `'light'` → `'dark'`), mirrored by the pre-paint boot script in `index.html` (which also reads the redirect target's `?theme=`) and divergence-locked by `theme.test.js` executing the shipped script text. `?theme=` is consumed one-shot via `history.replaceState` preserving router history state and sibling params. Mount-only persist of the resolved initial theme; body `data-theme` repaints on change; cross-tab adoption never persists back.

**`src/utils/localStorage.js`** — `LOCAL_STORAGE_KEYS` (**15 base keys**):

| Group | Keys |
|---|---|
| Monsters | `monstersBookmarked`, `monsterFilter` (unsuffixed — consolidated dataset) |
| Spells | `spellFilter`, `spellsKnown`, `spellsPrepared`, `spellsBookmarked` (version-suffixed) |
| Magic items | `magicItemsFilter`, `magicItemsBookmarked` (unsuffixed) |
| Equipment | `equipmentItemsFilter`, `equipmentItemsBookmarked` (unsuffixed) |
| Feats | `featFilter` (version-suffixed) |
| Maneuvers | `maneuversFilter` (unsuffixed by design) |
| App | `ruleVersion`, `theme`, `diceSoundEnabled` |

Helpers (11): `getVersionedStorageKey(s)` (appends `2024` only for 2024), `sanitizeFilter` (fills missing + repairs wrong-typed values, warns once listing repairs), `savedFilterNeedsRewrite` (write-through convergence), `get/setLocalStorageItem` (JSON, warn-guarded reads), `getLocalStorageList`, `removeLocalStorageItem`, `get/setLocalStorageString` (raw — used by ruleVersion/theme). Corrupt storage is always **warn + fallback, never error**; write failures are `console.error`.

### 3.4 Data Layer (`src/data/`, 4 modules + barrel)

- **`dataServiceUtils.js`** — owns `dataCache` + `loadingPromises` (plain objects), `getBaseUrl()` (lazy `import.meta.env.BASE_URL`), `sort()`, `handleError()`, `__clearCache()` (test helper).
- **`dataServiceCore.js`** — `fetchAndCache(key, url)`: cache hit → return; in-flight → dedup promise; else fetch → throw on `!ok` → store → clear promise in `finally` (failures are never cached; retry genuinely refetches). No built-in backoff — retry is caller-driven.
- **`dataServiceHooks.js`** — `useDataCache(key, url)` returning `{ data, loading, error, retry }` (key change = version switch; effect re-runs on `[key, url, attempt]`) plus **23 named hooks**, one per runtime dataset (5e: abilityScores, conditions, equipment, feats, locations, magicItems, monsters, monsterTypes, monsterSubtypes, playerClasses, races, rules, spells, weaponProperties, fightingStyles, wildMagicSurge; 2024: spells, classes, races, backgrounds, feats, weaponMastery, maneuvers).
- **`dataService.js`** — backward-compat barrel re-exporting everything.

**`src/hooks/useVersionedData.js`** — entity map over exactly **4 versioned entities** (spells, classes, feats, races), each mapping 5e/2024 → cache key + JSON path; `getVersionedDataConfig(entity, version)` is the pure accessor used by the cross-version deep-link hook. Unknown entity/version throws. **Known drift:** 2024 classes resolve to cache key `playerClasses2024` here but `classes2024` in `use2024Classes()` — same file, two cache entries, redundant refetch when a lane switches between the hooks.

### 3.5 Adapters (`src/components/adapters/`)

| File | Export | Contract |
|---|---|---|
| `monsterAdapters.js` | `normalizeMonster2024` | 2024 monster JSON → common camelCase shape (`version:'2024'`); whole-action passthrough (strips only `automation`); lair actions unified from 3 shapes; IRV reconciled via `utils/monsterIrv.js` |
| `spellAdapters.js` | `normalizeSpell5e`, `normalizeSpell2024` | per-version spell JSON → common shape; tolerant `material||materials` read; status-effect normalization |
| `magicItemAdapters.js` | `normalizeMagicItem` | ONE shared dataset for both versions; drops dead fields; keeps upstream quirks verbatim |
| `index.js` | barrel | re-exports the normalizers |

Monsters normalize through the 2024 adapter for **both** versions (consolidated dataset). Magic items have no 2024 variant.

### 3.6 Logic Layer (`src/hooks/`, 15 modules)

- **Data/nav:** `useRouteInfo`, `useVersionedData` (+config accessor), `useSearchIndex` — command-palette index over **12 datasets** (4 versioned + 8 shared; equipment version-scoped via `filterByRuleVersion`), tier ranking (exact/prefix/substring) with smart-quote fold + hyphen/space normalization, `MAX_RESULTS = 50`, returns `{results, totalMatches, isLoading, hasError}`.
- **Filtering:** `useMonsterFilter` (URL-first load → sanitized persisted → defaults; change-effect persists; `showMonster` predicate with CR/XP/name/size/type/bookmarked axes and `''` sentinels) and `useSpellFilter.js` — **which contains no hook**: it exports the pure predicate `filterSpells` (dual-version casting-time vocabularies, status Known/Prepared semantics).
- **Persistence:** `useBookmarks(storageKey)` (generic, key-change-safe), `useMonsterBookmarks` (bespoke duplicate with hardcoded key — consolidation candidate), `useSpellPersistence` (versioned known/prepared lists, dual key-change refs).
- **Deep-link:** `useHiddenDeepLinkTarget` (6 lane importers — pure diagnostic feeding `DeepLinkHiddenNotice`), `useVersionGatedDeepLinkTarget` (4 importers — lazily warms the sibling version's dataset to detect cross-version targets), `useUrlFilterReapply` (4 filter lanes — Back/Forward param re-apply with divergence guard + functional-updater bail-out).
- **Overlay/chrome:** `useEscapeClose` (3 importers), `useOverlayDialog` (focus-trapped `.cover-overlay` dialog contract with focus return — MonsterCard, Locations), `useCopyLink` (share-URL build + clipboard + 2s status + manual fallback).
- **Domain:** `usePlayerClassLogic` (5e class-card expansion state machine, deduped features, HTML spell grouping).

### 3.7 Utils Layer (`src/utils/`, 36 modules)

- **Filter-URL family (lane-parity spine):** `filterUrl.js` (spells-bespoke: 7 keys, URL-boundary clamps for level/name/enums, `normalizeNameParam` replaceState rewrite), `laneFilterUrl.js` (`createLaneFilterUrl` factory) + `monsterFilterUrl` / `magicItemFilterUrl` / `equipmentFilterUrl` instances, `bookmarkedFilter.js` (shared bookmarked-axis vocabulary + predicate; legacy `'Bookmarked'` normalizes on load), `filterName.js` (`MAX_NAME_LENGTH = 49` single source), `filterDefaults.js` (`isDefaultFilter` gating `FilterResetControl`), `spellFilterDefaults.js`, `cardIndexParams.js` (`?index=` expand-merge/collapse-strip writer + reader).
- **Vocabulary modules** (form options + URL clamps, one SSOT each): `spellFilterOptions`, `monsterFilterOptions`, `magicItemFilterOptions`, `equipmentFilterOptions`, `equipmentRuleVersionFilter` (`filterByRuleVersion`; Tools exempt from the `rules` tag gate).
- **Monster domain:** `monsterUtils` (name/CR/image-URL), `monsterGrouping` (two-phase lore grouping: subtype→authoritative parent type, type fallback), `monsterIrv` (split-2024 vs legacy mixed immunity keys; 17-name legacy condition set), `monsterActionDetails` (33-key clause builder; rays/zone/variants/roar stages; `unknownActionFields` safety net), `monsterActionFormat` (pure value formatters; dice-average math).
- **Other domain:** `spellUtils` (level tiers, land-type grouping, area-of-effect shapes, scaling-map formatting), `raceUtils` (slug, subrace keys, ability/language formatting), `classUtils` (prereq strings, spellcasting detection), `abilityNames` (normalizes 4 data spellings).
- **Text/HTML/identity:** `htmlUtils.js` — `renderHtmlContent` DOMPurify wrapper, **26-tag/8-attr allowlist**, the biggest util (28 component importers); `htmlEntityDecode.js` (matching-side full decode vs display-safe render subset; single-pass, `&nbsp;` deliberately excluded); `smartQuoteFold.js` (U+2018/2019 → U+0027 both matching sides); `slug.js` (`slugify`/`normaliseIndexParam` — DOM-id ↔ `?index=` agreement for index-less datasets; 10 importers).
- **UI contract:** `cardToggleProps.js` — pure props builder (role/tabIndex/aria-expanded + Enter/Space) spread on **18 card components**.
- **Field pipeline:** `fieldFormatters.js` (asDie/asFeet/asList…, `hasValue` keeps legitimate 0), `fieldRenderers.js` (shouldRender/resolveValue/resolveColumns; `showZero` opt-in), `fieldCoverage.js` + `field-configs/` (**DATA_FILE_REGISTRY, 23 entries** = MANIFEST 18 + 5 dnd-tools-owned datasets; entry shape `{path, component|exclude, note}`; global exclusion `**.automation`). Registry consumers are OFFLINE only: `fieldCoverage.test.js`, `check-data-coverage.mjs`, `check-data-quality.mjs`.
- **Storage/theme/scroll:** `localStorage.js`, `theme.js`, `scrollBehavior.js` (`'auto'` under reduced-motion, `'smooth'` otherwise — every JS smooth-scroll call site routes through it; `scrollRestore.js` deliberately keeps `'instant'`), `scrollRestore.js`.

### 3.8 Feature Modules (`src/components/`)

**Chrome:** `NavTop` (Bootstrap navbar; version toggle `.navTop-version-btn` with `aria-pressed`; dynamic theme-toggle name `Theme: dark|light`; custom non-Bootstrap dropdowns; manual collapse-close on location change), `BackToTop` (scrollY > 400), `ErrorBoundary` (catcher keyed on `ruleVersion` → version switch remounts and clears errors; chunk-load failures make "Try again" reload the page), `CommandPalette` (dialog contract; loading state suppresses the list; error hint joins the footer and suppresses "No matches"; null-selection invariant — Enter inert until arrows/hover/typed char), `NotFound`, `LegacyRedirect`.

**Dice roller (`dice-roller/`, 6 files):** `DiceRoller` (always-visible bottom-left tray; d4–d20 hand-drawn SVG silhouettes + sound toggle; die persists across route changes, not reloads; owns one app-lifetime `DiceAudio`) → lazy `DiceStage` (full-window overlay, canvas positioned imperatively at 60fps, hit-box dismiss button, `aria-live` result badge; error state gets its own dismiss + Escape) → `diceScene.js` (three.js throw/tumble/bounce/settle; ROLL_MS 1600, reduced-motion 300; settle lands the engraved face square to camera) → `diceUtils.js` (pure roll math; d10 face 0 reads as 10; target-quaternion computation) → `diceAudio.js` (Web Audio cues from `public/audio/dice/`, degrades to silence). A source-level stacking test locks the z-index band.

**common/ (42 comps):** state primitives (`StateMessage` loading/empty/error, `EmptyFilterState`, `FilterResetControl` — in-form reset gated on non-default filter + results present, one-reset-per-screen discipline, `FilterShareRow`); badges/fields (`CategoryBadge`, `FieldInfo`, `FieldInfoVariants`/`TableInfo`, `RangeEffects`); four notices (`DeepLinkHiddenNotice`, `VersionGatedContentNotice`, `Only2024ContentNotice`, `Only5eContentNotice` — all `role="status"` + testids; Only* notices live-track the toggle); **monster card family** (`MonsterCard` composing Stats/AbilityScores/Defenses/Actions(+UsageBadge)/ActionDetails/Reactions/LegendaryActions/RegionalEffects/Rays/Prose/GenericFields safety net); **spell family** (`SpellCard` controlled-expand + known/prepared/bookmark callbacks, `SpellDetails`, `SpellDcInfo`, `SpellScalingInfo`, `SpellFilter`); **magic-item family** (`MagicItemCard` + `sectionRenderers` slot map: Sections/Spellcasting/Bonuses/Traits/Tables/Stats/Artifact).

**Lanes:**
- `spells/` (4) — `Spells.jsx`: version-agnostic rendering over `useVersionedData('spells')`; URL-first filter load; effect-persist; both deep-link notices; fresh-start hint (`FilterFreshStartNotice` + `filterFreshStartHint.js`) when a version toggle lands the lane at defaults; share row; `Spell.jsx` thin 5e wrapper; `SpellFilter.jsx` re-export shim.
- `monsters/` (5) — `MonsterSearch` + `MonsterLore` render the **2024-named components for both versions** (consolidated dataset); lore nests type-group → subtype → monster with `?index=` three-way sync; small filter primitives `NameInput`/`SelectFilter` are consumed cross-module by common/ and 2024/ forms.
- `magic-items/` (1) — single version-agnostic page; filter form is `MagicItems2024FilterForm` unconditionally (name is a misnomer — it is the only form).
- `equipment-items/` (6) — version-branched **by data filter, not component** (`filterByRuleVersion`); `EquipmentCategoryDetails` (294 lines — near cap) renders per-category bodies with 2024-gated blocks (tool abilities, weapon mastery); write-through filter persistence.
- `rules/` (14 + 2 utils) — `RulesSearch` (sticky in-page full-text search; entity-decode + smart-quote folding; match nav ArrowUp/Down + Alt+J/K, Escape clears; `<mark>` highlighting), reference pages (AbilityScores, Conditions, Feats version-branched with legacy-name migration, Races version-branched with race+subrace deep links, FightingStyles, WildMagicSurge).
- `rules/player-classes/` (27) — version-branched page; 5e card tree driven by `usePlayerClassLogic` with **12 near-identical per-class `*Stats` leaf components**; 2024 tree in `2024/rules/player-classes/` (9 comps) uses a single `ClassLevelRenderers` barrel instead — two parallel leaf-families in two styles.
- `2024/` — routed 2024-only pages (`Backgrounds2024`, `WeaponMastery2024`, `Maneuvers2024`) + shared 2024-named components reused by unified lanes (`Monster2024*`, `MagicItems2024FilterForm`, `Feat2024`+filter, `RaceItem2024`, `PlayerClass2024*` family).
- `Locations.jsx` — cards + full-screen map overlays (`useOverlayDialog`) + print-only map block.

**Version-branch summary:** branched = Feats, Races, PlayerClasses, Equipment (data-filter), Conditions (item-level) · 2024-only pages = Backgrounds, Weapon Mastery, Maneuvers · 5e-content pages (notice under 2024) = Fighting Styles, Wild Magic Surge, Ability Scores · version-agnostic = Spells, MagicItems, MonsterSearch, MonsterLore, Rules-general.

### 3.9 Build, Config & Deployment

- **`vite.config.js`** — `base: '/dnd-tools/'` (dev included); JS entry/chunk filenames hashed; image assets (`jpg|jpeg|png|gif|webp`) deliberately **unhashed** for stable GH-Pages URLs.
- **`vitest.config.js`** — jsdom (`url: http://localhost/`), globals, setup `src/test/setup.js`, v8 coverage; include `src/**/*.{test,spec}.{js,jsx}`.
- **`eslint.config.js`** — flat config; `no-unused-vars` (ignores `^[A-Z_]`), `no-console` (warn/error only — warn is the sanctioned read-guard level), `prefer-const`, `react/no-array-index-key`; **`max-lines: 300` / `max-lines-per-function: 200`** (off for tests). Several files hug the cap (MagicItems.jsx 299, EquipmentCategoryDetails.jsx 294, diceScene.js 288, Spells.jsx 285).
- **Deployment** — manual `npm run deploy` (`gh-pages -d dist`). **No CI, no GitHub Actions, no git hooks, no husky/lint-staged.** GH-Pages SPA routing: `public/404.html` → `sessionStorage.redirect` → root-document restore script; the pre-paint theme boot runs before the restore and reads the redirect target's `?theme=`.
- **PWA** — `manifest.webmanifest` (standalone, 192/512 icons); **no service worker** → installable but not offline.

### 3.10 Tooling & QA Ecosystem

- **`scripts/sync-data.mjs`** — MANIFEST of **18 files (11 × 5e + 7 × 2024)**; source default `../dnd-campaign-suite/public/data` (override: `--source` or `CAMPAIGN_SUITE_DATA` env); size + SHA-256 comparison; `--dry-run`, `--check` (exit 1 on drift; any missing manifest file exits 1). `monster-types.json` / `monster-subtypes.json` are deliberately OUT (dnd-tools-owned).
- **`scripts/check-data-coverage.mjs`** — registry-vs-data diff (unaccounted/stale/excluded); `--strict` exits 1; stdout only.
- **`scripts/check-data-quality.mjs`** — **19 check functions** (18 per-file rules + orphaned-files + unreadable-file) over the 23 registry files; writes `docs/data-quality-report.md` (deterministic; currently 103 findings across 13 rules); **always exits 0** ("flag, don't paper over").
- **`.opencode/`** — six commands (`e2e-explore`, `e2e-fix-bugs`, `e2e-implement-improvements`, `test-maintain`, `test-bugs-fix`, `readme`); `plans/` = decisions-log README + active plans + `resolved/` (54 bug plans) + test-maintain workflow files; `skills/architecture/SKILL.md` loaded via root `.opencode.json`.
- **Test conventions** — co-located `*.test.{js,jsx}` with `// @maintained-by-ai <date>` headers; concern-suffixed contract-test splits (`.dataError`, `.emptyState`, `.filterReset`, `.shareUrl`, `.backNavFilter`, `.hiddenDeepLink`, `.urlSync`, `.deepLinkScroll`, `.legacyAllName`…); six "orphan" integrity gates in `src/utils/` with no source sibling (`classesDataIntegrity`, `wildMagicSurgeDataIntegrity`, `monsterImages`, `monsterLoreCoverage`, `syncDrift`, `fieldCoverage`) reading `public/data/**` via `readFileSync`.

---

## 4. Data Flow

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Upstream (offline, manual)                                              │
│  dnd-campaign-suite/public/data ──sync-data.mjs (MANIFEST 18 = 11+7)──►  │
│  dnd-tools/public/data (29 files: 23 runtime-consumed + 6 legacy         │
│  orphans; + 2 dnd-tools-owned: monster-types/subtypes)                   │
│  field-configs registry ──check-data-coverage / check-data-quality──►    │
│  docs/data-quality-report.md          syncDrift.test.js pins --check     │
└──────────────────────────────────────────────────────────────────────────┘
                                     │  fetched at runtime (once per page load)
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  Data Layer                                                              │
│  lane hook (useSpells / useVersionedData(entity) / useMonsters…)         │
│    → useDataCache(key,url) → fetchAndCache (dedup) → dataCache (session) │
│    → adapters normalize version-specific shapes (monsters/spells/items)  │
└──────────────────────────────────────────────────────────────────────────┘
                                     │
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  State & Interaction                                                     │
│  RuleVersionContext (5e/2024, versionSwitch signal, cross-tab adoption)  │
│  ThemeContext (dark/light, ?theme= one-shot, boot-script mirror)         │
│  localStorage (15 keys + 2024 variants: filters, bookmarks, known/       │
│  prepared, diceSoundEnabled) — warn-guarded reads, write-through/persist │
│  URL params: ?index= (expand+scroll, source of truth) + filter params    │
│  (4 lanes; URL-first load; Back/Forward re-apply)                        │
└──────────────────────────────────────────────────────────────────────────┘
                                     │
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  Render                                                                  │
│  lane pages → cards (cardToggleProps headers, controlled expand) →       │
│  DOMPurify-sanitized HTML (htmlUtils) → field-renderer pipeline          │
│  chrome: NavTop / CommandPalette (12-dataset lazy index) / DiceRoller    │
│  (three.js, lazy GLB+audio) / BackToTop / print.css                      │
└──────────────────────────────────────────────────────────────────────────┘
```

**Data lifecycle:** component mounts → data hook → `fetchAndCache` (cache hit, dedup, or fetch) → adapters (where applicable) → render. Failures surface `{error, retry}`; all 17 data lanes render an error `StateMessage` with a working "Try again".

**Deep-link lifecycle:** `?index=` → `cardIndexFromParams` (URL-derived, never state) → card expands → `scrollIntoView` after a 300ms settle, skipping when the target is already fully in view below the 61px navbar, else `window.scrollTo` with `scrollBehavior()` (reduced-motion aware). Filter-hidden targets get `DeepLinkHiddenNotice` (Reveal is user-initiated); sibling-version targets get `VersionGatedContentNotice` (switch button, no reload).

**Persistence lifecycle:** interactions write through hooks to `localStorage` (versioned keys for spells/feats families; unsuffixed for consolidated-dataset lanes); loads prefer URL params → sanitized storage → defaults; `sanitizeFilter` repairs wrong-typed values with a warn; corrupt non-JSON logs a read-guard warn and falls back to defaults (never an error).

---

## 5. Dependency Graph (Textual)

```
main.jsx
  └── ThemeProvider (context)
        └── App.jsx
              ├── RuleVersionProvider (context; versionSwitch signal; scroll-restore capture)
              │     └── BrowserRouter (basename = BASE_URL)
              │           ├── NavTop ← navRoutes.js (requiredVersion filtering) + useRouteInfo
              │           │     └── useRuleVersion / useTheme (toggles)
              │           ├── ErrorBoundary (keyed on ruleVersion) → StateMessage
              │           │     └── Suspense → Routes (17 lazy pages + 16 LegacyRedirect + NotFound)
              │           ├── BackToTop (scrollBehavior)
              │           ├── DiceRoller (app-lifetime DiceAudio; lazy DiceStage → diceScene/diceUtils)
              │           └── CommandPalette (mounted only while open)
              │                 └── useSearchIndex (12 datasets, lazy)
              │
              ├── Spells ← useVersionedData('spells') + useSpellPersistence + useBookmarks
              │     ├── filterUrl.js / spellFilterDefaults / FilterFreshStartNotice
              │     ├── useHiddenDeepLinkTarget + useVersionGatedDeepLinkTarget + useUrlFilterReapply
              │     └── Spell → normalizeSpell5e → common SpellCard family
              ├── MonsterSearch / MonsterLore ← useMonsters (consolidated)
              │     ├── useMonsterFilter / useMonsterBookmarks
              │     ├── monsterGrouping (lore) · normalizeMonster2024 → common MonsterCard family
              │     └── renders 2024/monsters components for BOTH versions
              ├── MagicItems ← useMagicItems + normalizeMagicItem → MagicItemCard + MagicItemSections
              ├── EquipmentItems ← useEquipment + filterByRuleVersion → EquipmentItem(+CategoryDetails)
              ├── Rules ← useRules → RulesSearch (ruleSearchUtils + htmlEntityDecode + smartQuoteFold)
              ├── Feats / Races / PlayerClasses (version-branched)
              │     ├── useVersionedData('feats'|'races'|'classes')
              │     ├── 2024: Feat2024 / RaceItem2024 / PlayerClass2024* (ClassLevelRenderers barrel)
              │     └── 5e: Feat / RaceItem(+Subraces) / PlayerClass → usePlayerClassLogic → 12 *Stats leaves
              ├── Locations ← useLocations + useOverlayDialog + Cover overlay
              └── 2024-only: Backgrounds2024 / WeaponMastery2024 / Maneuvers2024
```

**Cross-cutting backbone (importer counts):** `htmlUtils.renderHtmlContent` (28) · `cardToggleProps` (18) · `fieldFormatters` (12) · `localStorage` (11 direct) · `slug` (10) · `bookmarkedFilter` (8) · lane-parity spine: `filterName` (5), `createLaneFilterUrl` factory (3 lane modules), `cardIndexParams` (4 lanes), `useUrlFilterReapply` (4 lanes), `useHiddenDeepLinkTarget` (6 lanes). Offline-only by design: `fieldCoverage` + `field-configs/*` (scripts + coverage test), `laneFilterUrl.js` (its lane instances). **No dead hooks/utils found** — every module has ≥1 non-test importer or script consumer.

**Notable couplings:** shared filter primitives (`SelectFilter`, `NameInput`) live in `monsters/` yet are imported by `common/`, `equipment-items/`, and two `2024/` dirs (inverted dependency direction); `common/SpellFilter` consumes `monsters/SelectFilter`; four components import the `common/index.css` barrel (Cover/Trait/Subrace CSS).

---

## 6. Architectural Patterns

1. **Feature-based organization** — components grouped by domain, not technical role; each lane owns its page, filter form, and card components.
2. **Adapter pattern** — three normalizers unify version-specific JSON; UI works with one shape per family.
3. **Hook-based logic** — data, filtering, persistence, deep-link, and overlay logic all live in custom hooks; lanes stay thin.
4. **Entity-map abstraction** — `useVersionedData` prevents invalid version/entity combinations at the hook boundary.
5. **Lazy chrome** — palette index and dice 3D stack (three.js + GLBs + audio) load only on first use; routes are all code-split.
6. **Config-driven field rendering** — DATA_FILE_REGISTRY declares the renderable surface; runtime renderers consume it; offline checkers diff data against it.
7. **Lane-parity contracts** — every filter lane shares the same URL-first load, sanitize, persist, reset (one-affordance-per-screen), share-serialize, and Back/Forward re-apply behavior; deep-link handling (hidden/version-gated notices, `?index=` merge/strip) is uniform.
8. **Token design system + Bootstrap reskin** — ~90 tokens ported from dnd-campaign-suite; component-prefixed scoped CSS; no CSS modules; no inline styles; no `!important`.
9. **Enforced stacking + print budgets** — z-index bands (content ≤1001 < dice 1010 < navbar 1030 < modals 1050+ < cover overlays 1100 < palette 2000) and `no-print` classes, both source-level test-locked.
10. **Hermetic QA culture** — co-located contract tests with AI-maintenance headers; data-integrity gates run inside the test suite; sync drift is pinned by a test that spawns `sync-data.mjs --check`.

---

## 7. Key Architectural Decisions (ADR-style)

### ADR-001: Static JSON data — no backend
All game data ships as static JSON; no API server. **Rationale:** zero-cost GitHub Pages hosting, instant cached loads, works mid-session without infrastructure. **Trade-offs:** no real-time updates; data changes require sync + redeploy.

### ADR-002: In-memory session cache with deduplication
`dataCache` + `loadingPromises` per document; failures never cached; retry is caller-driven via the hook's `retry()`. **Rationale:** prevents redundant fetches and races within a session. **Trade-offs:** reloads refetch everything (no IndexedDB/service worker yet).

### ADR-003: Dual ruleset — split where data diverges, consolidated where it doesn't
Spells/classes/feats/races have per-version JSON + version-suffixed storage; monsters/magic-items/equipment are ONE dataset (adapters normalize; equipment filters by `rules` tag at render). Consolidated lanes render **2024-named components for both versions** — the prefix names the dataset shape, not a gate. Version switches are live (no reload): nav re-filters, ErrorBoundary remounts keyed lanes, `LegacyRedirect` auto-switches for `/2024/*` URLs, and cross-tab storage events adopt the change. **Trade-offs:** dual-shape predicates and adapters; "2024" naming can mislead readers; 2024-only lanes are nav-gated via `requiredVersion`.

### ADR-004: DOMPurify for all data HTML
Every JSON-sourced HTML string renders through `htmlUtils` (26-tag/8-attr allowlist) before `dangerouslySetInnerHTML`; matchers decode entities/smart quotes on both sides but the highlight path uses a display-safe decode subset that can never emit raw markup. **Trade-offs:** the allowlist must track data growth.

### ADR-005: GitHub Pages SPA routing with a subpath
`/dnd-tools/` base everywhere; `404.html` + `sessionStorage.redirect` restore; pre-paint theme boot (mirrored by `resolveTheme`, divergence-locked by test); unhashed images for stable URLs. **Trade-offs:** manual deploys; deployed site can lag `main`; no CI.

### ADR-006: One-way data sync from dnd-campaign-suite
`sync-data.mjs` copies an explicit 18-file MANIFEST (11 × 5e + 7 × 2024); comparison by size + SHA-256; `--check` gates. Five dnd-tools-owned datasets sit outside the MANIFEST (locations, rules, weapon-properties, monster-types, monster-subtypes). **Six legacy orphan JSONs** (actions, alignments, environments, languages, passive-skills, resistances-immunities) remain on disk, referenced by nothing and invisible to the orphan tooling (which only compares MANIFEST↔registry). Data defects are fixed UPSTREAM to closure (fix → commit upstream → sync → sync-data:check → commit here → record Resolution). **Trade-offs:** upstream latency for data fixes; orphan cleanup is an upstream decision.

### ADR-007: Port design tokens, keep Bootstrap
Campaign-suite's token system adopted verbatim; Bootstrap reskinned through variables + scoped component CSS; theme state shared across both apps (`?theme=` param + common raw `theme` key). **Trade-offs:** reskin must track Bootstrap surfaces; specificity battles fought with selectors, never `!important`.

---

## 8. Known Constraints and Assumptions

1. **Browser-only:** no server, no SSR, no external APIs beyond static JSON + images.
2. **Session-scoped cache:** reloads refetch; the PWA manifest confers installability, NOT offline support (no service worker).
3. **localStorage limits:** 15 base keys (+ 2024 variants); ~5–10MB per origin; unavailable in incognito; the MCP/QA profile is persistent and shared — QA runs must snapshot/restore exactly the keys they touch.
4. **No runtime schema validation:** JSON is assumed well-formed; quality is enforced OFFLINE (coverage `--strict`, 19-rule quality linter that always exits 0, drift pinned in tests).
5. **Bootstrap 5 dependency:** styling and JS behaviors depend on it; navbar dropdowns/collapse are partly hand-rolled around it.
6. **Image weight:** 643 unhashed JPGs ship with every deploy.
7. **ESLint caps:** `max-lines: 300` / `max-lines-per-function: 200` — enforced; multiple files sit within ~20 lines of the cap, so new fields often force splits first.
8. **React 19 StrictMode:** double-invoked effects/initializers are the dev contract; hooks must stay idempotent; ×2 warn counts are expected.
9. **No TypeScript:** shape contracts live in adapters, the field-config registry, and tests — not the type system.
10. **Manual deployment, no CI:** nothing automatically runs lint/tests/sync-drift/quality checks; deploys are hand-run.
11. **Known data-layer drift:** duplicate 2024-classes cache keys (`playerClasses2024` vs `classes2024`); six orphan JSON datasets; `locations.json` and `weapon-properties.json` are minified single-line files (line-count tooling under-reports them); `icons.svg` is a dead asset; the root `test/` directory is vestigial/empty (tests live beside sources).
12. **Doc/comment drift:** several script comments cite plan files that no longer exist (`02-data-sync.md`, "plan 07 Part B", a `plan/` dir for data-coverage); `.opencode/plans/README.md`'s decisions log still says "24 shared files" vs the actual 18-file MANIFEST.
13. **A11y contract (resolved 2026-12-12/13):** all card lanes now share `cardToggleProps` (18 components) and overlays share `useOverlayDialog` — the earlier SpellCard/MagicItemCard-only inconsistency is gone; keyboard-lane coverage beyond cards remains a QA lane, not a known gap.

---

## 9. Recommended Future Improvements

### 9.1 Architecture hygiene
- Resolve the duplicate 2024-classes cache key (single key or an alias in `useVersionedData`).
- Rename/re-home `useSpellFilter.js` (contains no hook — export `filterSpells` from a `spellFilterPredicate`-style module) or accept the misnomer deliberately.
- Move the shared filter primitives (`SelectFilter`, `NameInput`) out of `monsters/` into `common/` to fix the inverted dependency direction.
- Consolidate `useMonsterBookmarks` onto the generic `useBookmarks` (it is a less-general duplicate).
- De-duplicate `asLabel` (identical copies in `fieldFormatters.js` and `monsterActionFormat.js`).
- Fix stale plan references in script comments and the "24 shared files" line in `.opencode/plans/README.md`.

### 9.2 Data governance
- Decide the fate of the six orphan JSON datasets upstream (remove from disk or document); extend the orphan tooling beyond MANIFEST↔registry so they can't silently rot.
- Consider a `--strict` mode or CI gate for `check-data-quality` if/when findings should block (today it always exits 0 by design).

### 9.3 Performance & UX
- Virtual scrolling for the 636-card monster lane and 341/394-card spell lanes.
- Service worker + IndexedDB cache for offline support and faster reloads.
- Collapse the 12 near-identical 5e `*Stats.jsx` leaf components into a data-driven renderer (the 2024 `ClassLevelRenderers` barrel proves the pattern).
- Cross-reference links between related entities (spells ↔ monsters ↔ items) — `FieldInfo`'s `linkTo` mechanism already exists.
- Export/import of bookmarks and known/prepared lists for browser moves.

### 9.4 Engineering process
- Add CI (GitHub Actions) running `lint`, `test:run` (which now includes the sync-drift gate), and `check-data:strict` on PRs — deployment can stay manual.
- Standardize the router-mocking style (real `MemoryRouter` wrappers vs `vi.mock('react-router-dom')` partial mocks both exist) and extend `@testing-library/user-event` adoption (3 files today) for interaction tests.

---

*Document generated: 2026-12-13 — full regeneration via four sequentially-dispatched Explore segments (foundation / UI / logic / tooling+data), every claim re-derived from current source. Line-count statistics sourced from `docs/project-stats.md` (same date).*
*Source: https://github.com/PaulGilchrist/dnd-tools*
