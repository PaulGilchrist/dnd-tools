# D&D Tools — Architecture Document

> **Generated:** 2026-12-09 (full regeneration; replaces the 2026-05-07 version)
> **Repository:** https://github.com/PaulGilchrist/dnd-tools.git
> **Tech Stack:** React 19 · React Router DOM 7 · Bootstrap 5 · Vite 8 · Vitest 5 · DOMPurify 3 · Font Awesome 7. JavaScript/JSX only (no TypeScript).

---

## 1. High-Level Overview

D&D Tools is a client-side single-page application (SPA) that provides a comprehensive reference toolkit for Dungeons & Dragons players and Dungeon Masters: searchable, filterable, bookmarkable access to spells, monsters, magic items, equipment, rules, and locations across both the **5e (2014)** and **2024 (Essentials)** rule sets.

The application is deployed as a static site on GitHub Pages under the `/dnd-tools/` subpath. All game data is delivered as static JSON files from `public/data/`, **synced one-way from dnd-campaign-suite** (the authoritative source) via `scripts/sync-data.mjs`. There is no backend server — the entire application runs in the browser.

**Key characteristics:**

- **Rule-version aware:** supports both rule sets; the choice is persisted in `localStorage` and gates navigation, data sources, and card components.
- **Data-driven:** UI renders from JSON data files; a declarative field-config registry (`src/utils/field-configs/`) declares which data fields the UI can display, enforced by `npm run check-data`.
- **Themed:** a design-token system ported from dnd-campaign-suite (`src/styles/theme.css`, ~90 tokens) with dark default, explicit light, and OS-follow modes; theme carries over between the two apps via the `?theme=` URL param and a shared `theme` localStorage key.
- **Client-side caching:** JSON data is fetched once per page load and cached in memory (session-scoped, no debounce).
- **Lazy-loaded routes:** all 17 page components are code-split via `React.lazy()` + `Suspense`.
- **Bookmarkable/filterable/shareable:** filters, bookmarks, and known/prepared spell lists persist in `localStorage`; every page supports `?index=` deep links, and the Spells page adds shareable filter URLs.
- **Global search:** a command palette (Cmd/Ctrl+K) indexes spells (version-aware) plus the shared monster/magic-item/equipment datasets.
- **Manual deployment:** `npm run deploy` pushes `dist/` to GitHub Pages; no CI workflows exist.

---

## 2. Directory Structure

```
dnd-tools/
├── public/
│   ├── 404.html                     # SPA redirect helper for GitHub Pages (sessionStorage.redirect)
│   ├── manifest.webmanifest         # PWA manifest (installable; no service worker)
│   ├── tools-icon*.png              # favicon / apple-touch-icon / PWA icons
│   ├── images/                      # ~647 monster images (unhashed names, filename = monster index)
│   └── data/
│       ├── *.json                   # 22 files: 5e/generic data (spells, monsters, classes, …)
│       └── 2024/                    # 7 files: 2024 rule set (spells, classes, feats, races,
│                                    #   backgrounds, maneuvers, weapon-mastery)
├── src/
│   ├── main.jsx                     # Entry: Bootstrap CSS/JS + Font Awesome + theme.css +
│   │                                #   print.css + ThemeProvider + App
│   ├── App.jsx                      # 31 <Route> elements: 17 lazy-loaded pages + 14 redirects;
│   │                                #   RuleVersionProvider, chrome wiring, Cmd/Ctrl+K listener
│   ├── App.css / index.css          # Layout shell + token-consuming element rules (+ a11y rules)
│   ├── config/navRoutes.js          # Declarative nav config (links + dropdowns, requiredVersion)
│   ├── context/
│   │   ├── RuleVersionContext.jsx   # Global 5e/2024 toggle (persisted: 'ruleVersion')
│   │   └── ThemeContext.jsx         # Dark/light theme ('?theme=' param > persisted > dark default;
│   │                                #   sets body[data-theme], persists to 'theme')
│   ├── styles/
│   │   ├── theme.css                # ~90 design tokens ported from dnd-campaign-suite
│   │   └── print.css                # @media print stylesheet (native printing; no print button)
│   ├── data/
│   │   ├── dataService.js           # Barrel export (cache, hooks, utils)
│   │   ├── dataServiceCore.js       # fetchAndCache() — dedup + session cache
│   │   ├── dataServiceHooks.js      # useDataCache + 23 named data hooks
│   │   ├── dataServiceUtils.js      # dataCache, loadingPromises, getBaseUrl, sort, handleError,
│   │   │                            #   __clearCache (test helper)
│   │   └── utils.js                 # scrollIntoView() (61px navbar offset)
│   ├── hooks/
│   │   ├── useBookmarks.js          # Generic bookmark hook (keyed by index)
│   │   ├── useMonsterBookmarks.js   # Monster-specific bookmark hook (bespoke)
│   │   ├── useMonsterFilter.js      # Self-persisting monster filter (consolidated dataset)
│   │   ├── useSpellFilter.js        # Pure filterSpells() predicate (dual-shape 5e/2024)
│   │   ├── useSpellPersistence.js   # Known/prepared spell tracking (versioned keys)
│   │   ├── usePlayerClassLogic.js   # 5e class-card state machine
│   │   ├── useRouteInfo.js          # Nav filtering by requiredVersion + dropdown state
│   │   ├── useSearchIndex.js        # Command-palette search index (lazy, version-aware)
│   │   └── useVersionedData.js      # Entity map: 4 versioned entities (spells, classes, feats, races)
│   ├── utils/
│   │   ├── localStorage.js          # LOCAL_STORAGE_KEYS (16 keys) + safe JSON/string helpers
│   │   ├── htmlUtils.js             # DOMPurify-sanitized rendering for dangerouslySetInnerHTML
│   │   ├── field-configs/           # Declarative field registry (DATA_FILE_REGISTRY, 23 entries)
│   │   ├── fieldCoverage.js         # Data-vs-registry coverage checker (powers check-data)
│   │   ├── fieldFormatters.js       # asDie/asFeet/asList… display formatters
│   │   ├── fieldRenderers.js        # shouldRender/resolveValue/resolveColumns for field tables
│   │   ├── filterUrl.js             # filterToParams/paramsToFilter (shareable spell filters)
│   │   ├── monsterGrouping.js       # Type → subtype → monster grouping (lore page)
│   │   ├── monsterIrv.js            # 2024 split-IRV vs legacy mixed-immunities reconciliation
│   │   ├── monsterActionDetails.js  # Structured action clause builder (rays/zone/variants/roar)
│   │   ├── monsterActionFormat.js   # Action display formatting helpers
│   │   ├── monsterUtils.js          # getNameString, getMonsterImageUrl, parseChallengeRating
│   │   ├── abilityNames.js          # Ability name normalization (one shared map)
│   │   ├── classUtils.js            # Prerequisite strings, spellcasting detection
│   │   ├── raceUtils.js             # 2024 race ability/languages helpers
│   │   ├── slug.js                  # slugify + normaliseIndexParam (DOM ids ↔ ?index= agreement)
│   │   └── spellUtils.js            # Level tiers, land-type grouping, scaling-map formatting
│   ├── test/setup.js                # Vitest setup: imports @testing-library/jest-dom (only)
│   └── components/
│       ├── NavTop.jsx + .css        # Navbar: links, dropdowns, version toggle, search, theme toggle
│       ├── Locations.jsx + .css     # Location browser + full-screen map overlay
│       ├── adapters/                # monsterAdapters, spellAdapters, magicItemAdapters (+ barrel)
│       ├── common/                  # 33 JSX + 10 CSS: chrome (CommandPalette, BackToTop,
│       │                            #   ErrorBoundary, StateMessage, CategoryBadge) + card families
│       │                            #   (Monster*, Spell*, MagicItem*) + FieldInfo renderers
│       ├── spells/                  # Spells page (3 JSX): filters, share links, known/prepared
│       ├── monsters/                # Search + lore pages (5 JSX) over the consolidated dataset
│       ├── magic-items/             # Unified magic-items page (1 JSX)
│       ├── equipment-items/         # Equipment browser (6 JSX; plan-07 category-details split)
│       ├── rules/                   # General search + reference pages (14 JSX) + player-classes/
│       │                            #   (27 JSX: level tables, 12 per-class stat components)
│       └── 2024/                    # 23 JSX: Backgrounds2024, WeaponMastery2024, Maneuvers2024
│                                    #   (routed) + shared 2024-named components
├── scripts/
│   ├── sync-data.mjs                # One-way data sync from dnd-campaign-suite (MANIFEST: 18 files)
│   ├── check-data-coverage.mjs      # Data-vs-field-registry coverage (--strict)
│   ├── check-data-quality.mjs       # 17-rule data linter → docs/data-quality-report.md
│   └── generate-creatures*.py       # Authoring tools (ComfyUI image generation; not app build)
├── vite.config.js                   # base '/dnd-tools/'; hashed JS, unhashed images
├── vitest.config.js                 # jsdom, globals, v8 coverage
├── eslint.config.js                 # Flat config; max-lines 300 / max-lines-per-function 200
└── index.html                       # SPA entry + sessionStorage.redirect restore snippet
```

---

## 3. Module-by-Module Breakdown

### 3.1 Entry Points

**`src/main.jsx`** — Imports Bootstrap CSS + bundle JS, Font Awesome (`@fortawesome/fontawesome-free/css/all.css`), `styles/theme.css`, `index.css`, and `styles/print.css` (in that order). Renders `<StrictMode><ThemeProvider><App /></ThemeProvider></StrictMode>` into `#root`. Favicon/icons are static links in `index.html` (the old doc's "dynamic favicon" claim no longer applies).

**`src/App.jsx`** — Application root. Wraps everything in `RuleVersionProvider` and `BrowserRouter` with `basename={getBaseUrl() || '/'}`. Chrome wiring: `<NavTop onOpenSearch={...} />` → `.main-content` containing `<ErrorBoundary><Suspense fallback="Loading..."><Routes /></Suspense></ErrorBoundary>` → `<BackToTop />` → conditional `<CommandPalette />`. A `useEffect` keydown listener toggles the palette on Cmd/Ctrl+K. The palette is statically imported but **rendered only while open**, which is what makes its search index lazy.

**Route table — 31 `<Route>` elements:** 17 real lazy-loaded components + 14 `<Navigate>` redirects.

| Real route | Component | Notes |
|---|---|---|
| `/spells` | Spells | Root `/` redirects here |
| `/monsters/search` | MonsterSearch | Consolidated dataset, both versions |
| `/monsters/lore` | MonsterLore | Type → subtype → monster |
| `/magic-items` | MagicItems | Unified page, both versions |
| `/equipment-items` | EquipmentItems | Version-filtered by item `rules` field |
| `/rules/general` | Rules | Full-text search page |
| `/rules/ability-scores` | AbilityScores | |
| `/rules/classes` | PlayerClasses | Version-branched (5e/2024) |
| `/rules/conditions` | Conditions | |
| `/rules/feats` | Feats | Version-branched |
| `/rules/races` | Races | Version-branched |
| `/rules/fighting-styles` | FightingStyles | |
| `/rules/wild-magic-surge` | WildMagicSurge | 5e table |
| `/locations` | Locations | Map-image overlay |
| `/2024/rules/backgrounds` | Backgrounds2024 | 2024-only |
| `/2024/rules/weapon-mastery` | WeaponMastery2024 | 2024-only |
| `/2024/rules/maneuvers` | Maneuvers2024 | 2024-only |

Redirects (14): `/` → `/spells`; short-path aliases `/2024/backgrounds`, `/2024/weapon-mastery`, `/2024/maneuvers` → their `/2024/rules/...` forms; and 10 legacy `/2024/...` paths → unified routes (`/2024/spells` → `/spells`, `/2024/monsters/search|lore` → `/monsters/...`, `/2024/magic-items` → `/magic-items`, `/2024/[rules/]classes|races|feats` → `/rules/...`).

### 3.2 Routing Layer

**`src/config/navRoutes.js`** — Declarative navbar config: links (Equipment, Locations, Magic Items, Spells) and dropdowns (Monsters: Lore/Search; Rules: General, Abilities, Backgrounds, Classes, Conditions, Feats, Fighting Styles, Maneuvers, Races, Weapon Mastery, Wild Magic Surge). Items carry `requiredVersion: '2024'` where 2024-only (Backgrounds, Maneuvers, Weapon Mastery). Font Awesome icons per item.

**`src/hooks/useRouteInfo.js`** — Filters `navRoutes` dropdown items by the active rule version and manages dropdown open/active state from `useLocation()` (`isDropdownActive` uses `pathname.startsWith`).

### 3.3 State Management

**`src/context/RuleVersionContext.jsx`** — `ruleVersion` state initialized from `localStorage['ruleVersion']`, default `'5e'`; `updateRuleVersion` persists. `useRuleVersion()` throws outside the provider.

**`src/context/ThemeContext.jsx`** — `theme` state (`'dark' | 'light'`): `?theme=light|dark` URL param wins (carry-over from dnd-campaign-suite new-tab links), then the persisted `theme` key, then `'dark'`. Every change sets `document.body[data-theme]` and persists to `LOCAL_STORAGE_KEYS.THEME` — the same key dnd-campaign-suite uses, so both apps agree. Exposes `{ theme, toggleTheme }` (navbar sun/moon button).

**`src/utils/localStorage.js`** — `LOCAL_STORAGE_KEYS` (**15 keys**):

| Group | Keys |
|---|---|
| Monsters | `monstersBookmarked`, `monsterFilter` |
| Spells | `spellFilter`, `spellsKnown`, `spellsPrepared`, `spellsBookmarked` |
| Magic items | `magicItemsFilter`, `magicItemsBookmarked` |
| Equipment | `equipmentItemsFilter`, `equipmentItemsBookmarked` |
| Feats | `featFilter` |
| Maneuvers | `maneuversFilter` (unsuffixed by design — shared-dataset lane) |
| App | `url`, `ruleVersion`, `theme` |

Helpers: `getVersionedStorageKey(base, version)` (appends `2024` suffix only for 2024), `getVersionedStorageKeys`, `sanitizeFilter(defaults, saved)` (fills null/undefined — guards against corrupted saved filters), `get/setLocalStorageItem` (JSON, try/catch), `get/setLocalStorageString` (raw).

### 3.4 Data Layer (four files + barrel)

- **`dataService.js`** — backward-compatible barrel re-exporting everything below.
- **`dataServiceUtils.js`** — owns `dataCache` and `loadingPromises` (plain objects), plus `getBaseUrl()` (reads `import.meta.env.BASE_URL`, lazy for tests), `sort()`, `handleError()`, and `__clearCache()` (test helper). *(The 2026-05 doc had the cache in Core — that was wrong even then; it lives here.)*
- **`dataServiceCore.js`** — exports only `fetchAndCache(key, url)`: returns cached value, reuses an in-flight promise (dedup), otherwise fetches, throws on `!response.ok`, stores in `dataCache`, clears the promise in `finally`.
- **`dataServiceHooks.js`** — `useDataCache(key, url)` (generic; syncs cached state on key change for version switches; `{ data, loading, error }`) plus **23 named hooks**: `useAbilityScores`, `useConditions`, `useEquipment`, `useFeats`, `useLocations`, `useMagicItems`, `useMonsters`, `useMonsterTypes`, `useMonsterSubtypes`, `usePlayerClasses`, `useRaces`, `useRules`, `useSpells`, `use2024Spells`, `useWeaponProperties`, `use2024Classes`, `use2024Races`, `use2024Backgrounds`, `use2024Feats`, `useWeaponMastery2024`, `use2024Maneuvers`, `useFightingStyles`, `useWildMagicSurge`.

**`src/hooks/useVersionedData.js`** — entity map supporting exactly **4 entities**: `spells`, `classes`, `feats`, `races` — each mapping 5e/2024 to a cache key + JSON path (2024 cache keys are suffixed: `spells2024`, `playerClasses2024`, `feats2024`, `races2024`). Unknown entity/version throws. *(Monsters, monster types, and magic items are NOT in this map — those datasets are consolidated; see ADR-003.)*

### 3.5 Adapters (Data Normalization)

- **`monsterAdapters.js`** — `normalizeMonster2024(monster)` (2024 monsters; sets `version: '2024'`). IRV reconciled via `resolveMonsterIRV` (split 2024 keys vs legacy mixed `immunities`); actions/traits/reactions/legendary actions pass through whole (stripping only `automation`) with camelCase aliases; `normalizeLairActions2024` handles three lair-action shapes.
- **`spellAdapters.js`** — `normalizeSpell5e` / `normalizeSpell2024`; derive `savingThrow` from `dc.dc_type`, tolerate `material || materials`, pass through real `subclasses`/`dc`/`statusEffects`, normalize status effects via `formatStatusEffect`.
- **`magicItemAdapters.js`** — `normalizeMagicItem`: ONE shared dataset for both versions (there is no `2024/magic-items.json`); carries the plan-06 field set (`tableEffects`, `artifactProperties`, creature-like stats, etc.).

### 3.6 Feature Modules

- **`spells/`** (3 JSX) — `Spells.jsx` page: URL-first filter init (`paramsToFilter` beats localStorage), known/prepared/bookmarked booleans merged onto cards (`useSpellPersistence`, generic `useBookmarks`), cross-rules (unmarking known unprepares; preparing implies known), shareable filter links (Copy-link → `?` params, 2s "Link copied" status), `?index=` deep link with scroll, and the app's only "Reset filters" button (empty state). `Spell.jsx` is a thin `normalizeSpell5e` → `SpellCard` wrapper; `SpellFilter.jsx` re-exports the common form.
- **`monsters/`** (5 JSX) — `MonsterSearch.jsx` and `MonsterLore.jsx` render the **2024-named shared components** (`Monster2024*` in `2024/monsters/`) over the consolidated dataset. Lore groups via `groupSubtypesByType` with three-way expand state synced to `?index=`. Filter primitives: `NameInput`, `SelectFilter`; plus `Loading.jsx`. (The seven re-export shims onto `common/` and the test-only orphans `MonsterLairActions.jsx`/`MonsterSpecialAbilities.jsx` were deleted 2026-12-09 after an import-graph sweep; live monster rendering lives in `common/MonsterCard.jsx`.)
- **`magic-items/`** (1 JSX) — `MagicItems.jsx`: unified page for both versions; dedupes by index, merges bookmarks, filters via a `useCallback` predicate (attunement/bookmarked/name/rarity/type), persists under the non-versioned `magicItemsFilter` key, uses `MagicItems2024FilterForm` (shared) + `normalizeMagicItem` + `MagicItemSections` renderers. No empty-state component yet.
- **`equipment-items/`** (6 JSX) — `EquipmentItems.jsx` page with two predicates: `showEquipmentItem` (bookmarked/category/property/name/range, including a `'meele'→'melee'` data-typo fix) and `filterByRuleVersion` (item `rules` must match, except Tools). `EquipmentCategoryDetails.jsx` (286 lines — near the 300-line cap) is the plan-07 split: per-category detail renderers including 2024-only Tool lines and the Weapon Mastery line. `WeaponPropertyDescription.jsx` shows the selected property's description.
- **`rules/`** (14 JSX + `ruleSearchUtils.js`) — the general-search page is `RulesSearch.jsx`: flattened version-filtered rule list, `useReducer` match state, window keydown navigation (ArrowDown/Alt+J next, ArrowUp/Alt+K prev, Escape clears — skipped while focused in form fields), sticky container with "N of M" counter, `<mark>` highlighting via regex-escaped patterns, explicit-scroll-only policy. Other pages: AbilityScores, Conditions (`?index=`), Feats (version-branched; 2024 uses slugified ids + `Feat2024Filter`), FightingStyles, Races (version-branched; 2024 keyed by `slugifyRaceName` because 2024 races have no `index`), WildMagicSurge (`TableInfo`). (The test-only orphans `RulesFilter.jsx`/`RulesItem.jsx` were deleted 2026-12-09.)
- **`rules/player-classes/`** (27 JSX) — `PlayerClasses.jsx` version-branched page (`?index=` deep link). 5e: `PlayerClass` composed of Header → BasicInfo → Features → Levels → Subclasses, driven by `usePlayerClassLogic`; `LevelSelector` toggles level 0 (features view); `PlayerClassLevels` dispatches **twelve per-class stat components** by `playerClass.index` (Barbarian…Wizard) plus shared Feats/FeatureSpecificInfo/SpellcastingInfo/ClassFeatureItem renderers. Subclass disambiguation via `subclassLevelKey`.
- **`2024/`** (23 JSX) — genuinely 2024-only and routed: `Backgrounds2024`, `WeaponMastery2024`, `Maneuvers2024` (+ `Maneuver2024` cards), `PlayerClass2024*` family (CoreTraits → Majors → LevelProgression via one-renderer-per-class `ClassLevelRenderers.jsx` → Multiclassing), `RaceItem2024`, `Feat2024` — the latter four are **reused by the unified 5e/2024 pages**. Shared despite the name: `Monster2024*` components and `MagicItems2024FilterForm`. (The former orphans — `Feats2024.jsx`, `Races2024.jsx`, `PlayerClasses2024.jsx`, `Subrace2024.jsx`, `Monster2024Loading.jsx`, and the entire `2024/spells/` subtree — were deleted 2026-12-09 after an import-graph sweep; the `/2024/*` route redirects to the unified lanes remain, as they are live behavior for old links.)
- **`Locations.jsx`** — cards with `?index=` expand; Image button opens a full-screen `cover-overlay` (`common/Cover.css`, shared with monster art) showing `${BASE_URL}images/${location.image}`.

### 3.7 Shared Components (`src/components/common/` — 33 JSX, 10 CSS)

- **Chrome/state:** `CommandPalette` (lazy-mounted; `useSearchIndex`; substring match capped at 50 results; Arrow/Enter/Escape + overlay-click close; `role="dialog" aria-modal`), `BackToTop` (appears past 400px scroll), `ErrorBoundary` (class component → `StateMessage type="error"` + Try again), `StateMessage` (sanctioned loading/empty/error block; `role="alert"`/`"status"`), `CategoryBadge` (token-backed tones: spell-level tiers, magic-item type/rarity/attunement, feat type).
- **Monster stat-block family:** `MonsterCard` composes `MonsterStats` (thumbnail → full-screen `Cover` overlay), `MonsterAbilityScores`, `MonsterDefenses`, `MonsterActions` (one renderer for traits/actions/bonusActions/lairActions, `UsageBadge`), `MonsterReactions`, `MonsterLegendaryActions`, `MonsterRegionalEffects`, lair-actions block, and `MonsterProse`. Structured details go through `MonsterActionDetails` (`buildActionClauses`, rays/zone/variants/roar stages) with `MonsterGenericFields` as the key/value safety net for unrecognized fields.
- **Spell card family:** `SpellCard` (badges + Bookmarked/Prepared/Known checkboxes with cross-rule enforcement; accessible `role="button"` expand header) → `SpellDetails` + `SpellDcInfo` + `SpellScalingInfo` (four scaling-map shapes).
- **Magic-item card family:** `MagicItemCard` (up to three badges, bookmark, accessible expand header) + optional `sectionRenderers` (14 named 2024 renderers via `MagicItemSections`) + four always-on plan-06 blocks: `MagicItemStats`, `MagicItemTables`, `MagicItemArtifact`, `MagicItemTraits`.
- **Field-renderer system:** `FieldInfo` (config-driven scalar renderers; `linkTo` cross-links, e.g. Superiority Dice → `/2024/maneuvers`), `FieldInfoVariants` (`ChoiceInfo`/`ChoiceGroup`, `TableInfo`), `RangeEffects`.

### 3.8 Build & Configuration

- **`vite.config.js`** — `base: '/dnd-tools/'` (applies in dev too — localhost URLs need the prefix); JS entry/chunk filenames hashed; image assets (`jpg|jpeg|png|gif|webp`) deliberately **unhashed** for stable URLs across deploys; `outDir: 'dist'`.
- **`vitest.config.js`** — `globals: true`, jsdom environment (url `http://localhost/`), setup file `src/test/setup.js` (imports `@testing-library/jest-dom` — that's all), v8 coverage excluding tests/CSS/assets; include pattern `src/**/*.{test,spec}.{js,jsx}`.
- **`eslint.config.js`** — flat config over `js.recommended` + react + react-hooks + react-refresh; `no-unused-vars` (ignores `^[A-Z_]`), `no-console` (warn/error only), `prefer-const`, `react/no-array-index-key`; **caps: `max-lines: 300`, `max-lines-per-function: 200`** (both off for test files).
- **Deployment** — `"deploy": "gh-pages -d dist"`; no GitHub Actions workflows (manual). GitHub Pages SPA routing: `public/404.html` stores `sessionStorage.redirect` and replaces to `/dnd-tools/`; an inline script in `index.html` restores the deep link via `history.replaceState`.
- **PWA** — `manifest.webmanifest` (standalone display, icons) makes the app installable; **no service worker**, so there is no offline capability.

---

## 4. Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│  Upstream (offline, manual)                                          │
│  dnd-campaign-suite/public/data  ──sync-data.mjs (MANIFEST: 18)──►  │
│  dnd-tools/public/data  (22 × 5e/generic + 7 × 2024 JSON)           │
│  field-configs registry ──check-data-coverage / check-data-quality──►│
│  docs/data-quality-report.md                                         │
└─────────────────────────────────────────────────────────────────────┘
                                     │  fetched at runtime
                                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  User Interaction (React components)                                 │
│  - Filters, bookmarks, rule version toggle, theme toggle,            │
│    known/prepared spells, command palette, deep links                │
└─────────────────────────────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  State Management                                                    │
│  ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────────┐ │
│  │ RuleVersionCtx   │ │ ThemeContext     │ │ localStorage (16 key │ │
│  │ (5e/2024)        │ │ (dark/light/?t=) │ │  filters, bookmarks, │ │
│  └──────────────────┘ └──────────────────┘ │  known/prepared…)    │ │
│                                            └──────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Data Fetching Layer                                                 │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────────┐   │
│  │ useDataCache │→ │ fetchAndCache()  │→ │ dataCache            │   │
│  │ (24 hooks)   │  │ (dedup)          │  │ (session-scoped)     │   │
│  └──────────────┘  └──────────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Static JSON (public/data/) + images (public/images/, ~647 files)    │
└─────────────────────────────────────────────────────────────────────┘
```

**Data lifecycle:**
1. Component mounts → calls a data hook (e.g. `useSpells()`, or `useVersionedData('spells')` for versioned entities).
2. Hook calls `fetchAndCache(key, url)` with the cache key and base-path-relative URL.
3. `fetchAndCache` checks `dataCache` (return cached) or `loadingPromises` (deduplicate concurrent requests).
4. If new, fetches the JSON, stores it in `dataCache`, returns the result. Component renders (adapters normalize version-specific shapes first where applicable).

**User persistence lifecycle:**
1. User interacts (sets filter, bookmarks, marks spell known, toggles theme/version).
2. Hook writes to `localStorage` — versioned keys via `getVersionedStorageKey` for spell filters/bookmarks/known/prepared; plain keys elsewhere.
3. On next visit, hooks read from `localStorage` (`sanitizeFilter` guards corrupted values) and restore state. URL params win over stored filter state on the Spells page.

---

## 5. Dependency Graph (Textual)

```
main.jsx
  └── ThemeProvider (context: dark/light, ?theme= carry-over)
        └── App.jsx
              ├── RuleVersionProvider (context: 5e/2024)
              │     └── RuleVersionContext
              ├── BrowserRouter (basename = BASE_URL)
              │     ├── NavTop
              │     │     ├── useRouteInfo (navRoutes config + location)
              │     │     ├── useRuleVersion (version toggle buttons)
              │     │     └── useTheme (theme toggle button)
              │     ├── NavTop ← navRoutes.js (requiredVersion filtering)
              │     ├── ErrorBoundary → StateMessage
              │     │     └── Suspense → Routes (17 lazy-loaded pages + 14 redirects)
              │     ├── BackToTop
              │     └── CommandPalette (mounted only while open)
              │           └── useSearchIndex
              │                 ├── useVersionedData('spells')  (version-aware)
              │                 └── useMonsters / useMagicItems / useEquipment (shared)
              │
              ├── Spells
              │     ├── useVersionedData('spells') → useDataCache → fetchAndCache
              │     ├── useSpellPersistence (versioned known/prepared)
              │     ├── useBookmarks(spellFilter/bookmarked keys)
              │     ├── filterUrl.js (shareable filter params)
              │     └── Spell → normalizeSpell5e → SpellCard → SpellDetails/DcInfo/ScalingInfo
              │
              ├── MonsterSearch / MonsterLore
              │     ├── useMonsters() (consolidated dataset, both versions)
              │     ├── useMonsterFilter() / useMonsterBookmarks() (plain keys)
              │     ├── monsterGrouping.js (lore) + monsterIrv.js (via adapter)
              │     └── Monster2024* → normalizeMonster2024 → MonsterCard → section family
              │
              ├── MagicItems
              │     ├── useMagicItems() (shared dataset) + normalizeMagicItem
              │     └── MagicItemCard → MagicItemSections (14 renderers) + plan-06 blocks
              │
              ├── EquipmentItems
              │     ├── useEquipment() + version predicate on item.rules
              │     └── EquipmentItem → EquipmentCategoryDetails (plan-07 split)
              │
              ├── Rules (general) → RulesSearch → ruleSearchUtils.js
              │
              ├── Feats / Races / PlayerClasses (version-branched pages)
              │     ├── useVersionedData('feats'|'races'|'classes')
              │     ├── 2024: Feat2024 / RaceItem2024 / PlayerClass2024* (reused components)
              │     └── 5e: Feat / RaceItem+Subraces / PlayerClass → usePlayerClassLogic
              │           → PlayerClassLevels → 12 per-class stat components
              │
              ├── Locations → useLocations() + Cover overlay
              │
              └── 2024-only pages: Backgrounds2024, WeaponMastery2024, Maneuvers2024
```

**Cross-cutting dependencies:**
- All data hooks depend on `dataServiceUtils.js` (cache objects) + `dataServiceCore.js` (fetch).
- All HTML from data renders through `utils/htmlUtils.js` (DOMPurify).
- All persistence flows through `utils/localStorage.js` (16 keys + helpers).
- `RuleVersionContext` is consumed by `useVersionedData`, `useSpellPersistence`, `useRouteInfo`, `useSearchIndex`, and version-branched pages.
- `ThemeContext` is consumed by `main.jsx` (provider), `NavTop` (toggle), and `styles/theme.css` (`data-theme` selectors).
- The field-config registry (`utils/field-configs/`) is shared by runtime renderers (`FieldInfo*`) and the offline checkers (`scripts/check-data-coverage.mjs`, `check-data-quality.mjs`).

---

## 6. Architectural Patterns

### 6.1 Feature-Based Module Organization
Components are organized by feature domain (spells, monsters, magic-items, equipment-items, rules, locations, 2024) rather than by technical role. Each feature directory contains its own page, filter, and item components.

### 6.2 Adapter Pattern (Data Normalization)
Three adapter modules normalize version-specific JSON into common shapes so UI components work with one structure. Magic items use a single shared dataset; monsters normalize through the 2024 adapter for both versions.

### 6.3 Hook-Based State Management
Custom hooks encapsulate logic: **data hooks** (24 in `dataServiceHooks.js`), **business-logic hooks** (`useMonsterFilter`, `filterSpells`, `usePlayerClassLogic`), **persistence hooks** (`useSpellPersistence`, `useBookmarks`, `useMonsterBookmarks`), **navigation hooks** (`useRouteInfo`), and **chrome hooks** (`useSearchIndex`).

### 6.4 Entity Map Abstraction
`useVersionedData()` resolves the correct cache key and JSON path for one of 4 versioned entities (spells, classes, feats, races), preventing invalid version/entity combinations at the hook boundary.

### 6.5 Barrel Exports
`dataService.js` is the single import point for the data layer (cache, hooks, utilities).

### 6.6 Lazy Route Loading
All 17 page components load via `React.lazy()` + `Suspense`. The command palette is statically imported but conditionally mounted, keeping its index build off the critical path.

### 6.7 Config-Driven Field Rendering
`src/utils/field-configs/` declares, per data file, every field the UI can render (`DATA_FILE_REGISTRY`, 23 entries). Runtime renderers (`FieldInfo`, `FieldInfoVariants`) consume these configs, and `scripts/check-data-coverage.mjs` diffs actual JSON against the registry (`unaccounted` / `stale` / `excluded` paths). New data surfaces should extend the registry, not hand-roll markup.

### 6.8 Token Design System
`styles/theme.css` carries ~90 tokens ported from dnd-campaign-suite (`:root` dark default, `[data-theme="light"]`, `prefers-color-scheme` fallback for `body:not([data-theme])`). `index.css`/`App.css` reskin Bootstrap surfaces through `var(...)` only; component CSS uses component-prefixed global class names (there are no CSS modules — 27 CSS files, zero `*.module.css`).

### 6.9 Deep Links & Shareable Filters
Every list page derives its expanded card from `?index=` (hyphen-normalized, `scrollIntoView` with the 61px navbar offset) and writes/clears the param on expand/collapse. The Spells page additionally serializes filter state to URL params (`filterUrl.js`) with a Copy-link button; URL params beat localStorage on load.

---

## 7. Key Architectural Decisions

### ADR-001: Static JSON Data (No Backend)
**Decision:** All game data ships as static JSON in `public/data/`; no API server or database.

**Rationale:** Zero server costs (GitHub Pages), instant cached loads, simple versioning, and a reference tool that must work mid-session without infrastructure.

**Trade-offs:** No real-time updates; data changes require `sync-data` + redeploy.

### ADR-002: In-Memory Caching with Deduplication
**Decision:** Session-scoped `dataCache` + `loadingPromises` dedup in the data layer.

**Rationale:** Prevents redundant fetches and concurrent-request races within a session; appropriate for a reference tool.

**Trade-offs:** Data re-fetches on every page reload (no IndexedDB/service-worker persistence yet).

### ADR-003: Dual Rule Set Support — Split Files Where Data Diverges, Consolidated Where It Doesn't
**Decision:** Spells, classes, feats, and races have separate 5e and 2024 JSON files resolved through `useVersionedData` + version-suffixed localStorage keys. Monsters, magic items, and equipment use ONE consolidated dataset (2024 shape normalized by adapters; equipment filtered at render time by an item `rules` field).

**Rationale:** Duplicating a consolidated dataset per version would double sync surface for no user benefit; genuinely diverging content (spell lists, class tables) must stay separate.

**Trade-offs:** Components must handle dual data shapes (adapters + dual-shape predicates like `filterSpells` and `showMonster`); some 2024 features have no 5e equivalent (Backgrounds, Weapon Mastery, Maneuvers) and are nav-gated via `requiredVersion`.

### ADR-004: DOMPurify for HTML Rendering
**Decision:** All HTML from JSON is sanitized (`utils/htmlUtils.js`) before `dangerouslySetInnerHTML`, with an explicit allowlist of formatting tags/attributes.

**Rationale:** Data contains HTML-formatted descriptions; sanitization blocks XSS while keeping formatting.

**Trade-offs:** The allowlist must be maintained as data grows.

### ADR-005: GitHub Pages Deployment with SPA Routing
**Decision:** `/dnd-tools/` subpath + `404.html` `sessionStorage.redirect` restore; manual `gh-pages` deploys; unhashed image assets for stable URLs.

**Rationale:** Free hosting integrated with the Git workflow; the redirect pattern makes deep links and refreshes work client-side.

**Trade-offs:** No CI — deploys are a manual `npm run deploy`; no SSR.

### ADR-006: One-Way Data Sync from dnd-campaign-suite
**Decision:** `scripts/sync-data.mjs` copies an explicit 18-file MANIFEST (11 × 5e + 7 × 2024) from `../dnd-campaign-suite/public/data` into `public/data/`; comparison by size + SHA-256; `--check` exits 1 on drift. Six enumeration datasets (actions, alignments, environments, languages, passive-skills, resistances-immunities) and the name-bank files were deliberately dropped — the UI no longer fetches them (Names page moved to campaign-suite).

**Rationale:** campaign-suite is the authoritative source for shared game data; dnd-tools must not fork it, and local edits would be overwritten by the next sync.

**Trade-offs:** Data defects found in dnd-tools must be fixed upstream; the six orphaned JSON files still ship in `public/data/` but are unreferenced.

### ADR-007: Port Design Tokens + Reskin Bootstrap (Keep Bootstrap)
**Decision:** Adopt dnd-campaign-suite's token system verbatim (`styles/theme.css`, ~90 tokens), reskin Bootstrap 5 through variable overrides and scoped component CSS, and share theme state with campaign-suite via the `?theme=` URL param and the common `theme` localStorage key. Bootstrap is NOT removed.

**Rationale:** Visual consistency across the two companion apps at minimal migration risk; Bootstrap still provides structure and JS behaviors (collapse, dropdowns).

**Trade-offs:** Token overrides must track Bootstrap's surface classes; `!important` is forbidden project-wide, so specificity battles are fought with selectors, not overrides.

---

## 8. Known Constraints and Assumptions

1. **Browser-only:** no server, no SSR, no external API calls beyond fetching static JSON.
2. **Session-scoped data cache:** reloads re-fetch everything; there is no offline/service-worker support despite the PWA manifest.
3. **localStorage limits:** 16 keys of user state; ~5–10MB browser limits; unavailable in incognito. Corrupted values are tolerated via `sanitizeFilter`/try-catch, never validated.
4. **No runtime schema validation:** JSON is assumed well-formed. Quality is enforced OFFLINE by `check-data-coverage` (registry diff) and `check-data-quality` (17 rules → `docs/data-quality-report.md`), not at runtime.
5. **Bootstrap 5 dependency:** styling and JS behaviors depend on it; the reskin layer must keep pace with Bootstrap surfaces.
6. **Image weight:** ~647 monster images ship unhashed (stable URLs, larger deploys).
7. **ESLint caps:** `max-lines: 300`, `max-lines-per-function: 200` — enforced; several files sit near the cap (e.g. `EquipmentCategoryDetails.jsx` at 286 lines), so new fields often force splits.
8. **React 19 StrictMode:** double-invoked effects are part of the dev contract; hooks must stay idempotent.
9. **No TypeScript:** no build-time type checking; shape contracts live in adapters and the field-config registry.
10. **Manual deployment:** no CI workflows — lint/test/deploy are run by hand.
11. **Dead-code debt (mostly resolved 2026-12-09):** an import-graph sweep deleted the orphaned/unrouted components (`2024/spells/` subtree, `Feats2024`, `Races2024`, `PlayerClasses2024`, `Subrace2024`, `Monster2024Loading`, `RulesFilter`, `RulesItem`, `MonsterLairActions`, `MonsterSpecialAbilities`, plus seven `monsters/` re-export shims — 30 files with their tests). Six unreferenced JSON datasets in `public/data/` remain; they are synced one-way from dnd-campaign-suite, so removal is an upstream decision.
12. **Inconsistent a11y on cards:** `SpellCard`/`MagicItemCard` have accessible `role="button"` expand headers; `MonsterCard`, `EquipmentItem`, and others still use plain `div onClick` headers.
13. **Test-stack drift:** `@testing-library/user-event` is a devDependency but unused (0 files); router mocking mixes real `MemoryRouter` wrappers with `vi.mock('react-router-dom')`.

---

## 9. Recommended Future Improvements

### 9.1 Performance
- Virtual scrolling for monster/spell lists (hundreds of cards render when unfiltered).
- Service worker + IndexedDB data cache for offline support and faster reloads.
- Memoize/throttle the command-palette index build if dataset growth makes it perceptible.

### 9.2 Architecture
- Re-home or drop the unreferenced JSON datasets (item 11 above) upstream — the orphaned components were deleted 2026-12-09; the datasets are synced from dnd-campaign-suite, so the decision lives there.
- Converge bookmark handling on the generic `useBookmarks` hook (spells already use it; monsters/magic-items/equipment carry bespoke copies).
- Finish `StateMessage` adoption: several pages still render plain "Loading…" divs and lack empty/error states (e.g. MagicItems).
- Add "Reset filters" controls beyond the Spells page.
- Unify card-header accessibility (`role="button"` + keyboard) across all card components.
- Document adapter output contracts (the normalized shapes) next to each adapter file.

### 9.3 Feature Gaps
- Cross-reference links between related entities (spells ↔ monsters ↔ equipment) — `FieldInfo`'s `linkTo` already supports the mechanism.
- Export/import of bookmarks and known/prepared lists (JSON download/upload) for browser moves.

### 9.4 Testing
- Adopt `@testing-library/user-event` for interaction tests and pick one router-mocking style.
- Add integration tests for the data pipeline (hook → cache → adapter → render) using real JSON fixtures.
- E2E coverage now has a home: the `e2e-explore` / `e2e-fix-bugs` / `e2e-implement-improvements` commands in `.opencode/commands/`.

### 9.5 Maintainability
- Add CI (GitHub Actions) running `npm run lint`, `npm run test:run`, and `npm run sync-data:check` on PRs — deployment can stay manual.
- Gate `check-data-quality` findings in the same CI pass (it currently only writes a report).
- Consider a `complexity`/`max-depth` lint rule before cap-hugging files (286-line `EquipmentCategoryDetails.jsx`) tip over.

---

*Document generated: 2026-12-09 — full regeneration via segment-by-segment code analysis (foundation/routing/data layer + UI subsystems/tests), every claim verified against current source.*
*Source: https://github.com/PaulGilchrist/dnd-tools*