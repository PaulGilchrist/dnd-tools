# dnd-tools — App Exploration Map

> Live-claims document. Every row was re-derived in the run named in its date column, unless marked *(carried — unverified)*. Trust the live app over stale rows; staleness is event-driven (check `git log --since=<row date>` against the row's source paths before relying on a row for an area you enter).

**Run header — 2026-12-09 (run 2; built on run 1's map, which was already stale).**
novelty: first live descent of the post-map feature batch — the **DeepLinkHiddenNotice reveal flow** across all four wiring lanes (spells, monsters incl. the XP-cap widening, magic items, equipment), the **cross-version deep-link silent-no-op gap**, **Only2024ContentNotice** live-toggle on all three 2024-only pages, the **NotFound catch-all**, the **copy-link manual-copy fallback** (success + simulated denial), and **bookmark-filter-parity** (3-option filter + legacy `'Bookmarked'` carve-out on magic items & equipment). Also re-verified live the eight rows run 1 left as open bugs that have since been **fixed and moved to `.opencode/plans/resolved/`**: monster deep-link scroll, monster-lore deep link, rules-general `?index`, version-toggle state bleed, feats filter-key versioning, command-palette `?index` parity, weapon-mastery heading, unknown-route 404. **Result: 0 bug files** — every prior bug confirmed fixed live; 3 improvement-backlog entries added (cross-version deep links, legacy-bookmark select display, copy-link copied-flag reset). The cross-version deep-link gap is recorded under *Blocked / not verified* rather than filed, because the expected behavior is genuinely ambiguous (the shipped Reveal resets *user* filters and cannot uncover a version-gated target).

## App overview

Client-side React SPA (Vite, React Router, Bootstrap 5 + design tokens, DOMPurify for JSON-sourced HTML). **No backend** — all mutable state is `localStorage` on the origin. Served under base path `/dnd-tools/` in dev *and* prod (`http://localhost:5173/dnd-tools/`, `https://paulgilchrist.github.io/dnd-tools/`). Root `/` redirects to `/spells`.

### Routes (src/App.jsx, nav via src/config/navRoutes.js)

| Route | Component | Notes |
|---|---|---|
| `/` | → `/spells` (Navigate) | |
| `/spells` | spells/Spells | version-aware data (`spellFilter`/`spellsKnown`/… keys versioned); Copy-link share row w/ manual-copy fallback |
| `/equipment-items` | equipment-items/EquipmentItems | category filter reveals Range+Property; Property selection shows description panel; 3-option bookmark filter |
| `/locations` | Locations | expandable cards; "Image" button → `.cover-overlay` fullscreen map |
| `/magic-items` | magic-items/MagicItems | single dataset for both versions; `requiresAttunement` boolean; 3-option bookmark filter |
| `/monsters/search` | monsters/MonsterSearch | consolidated 636-monster list, version-agnostic; `monsterFilter` NOT versioned |
| `/monsters/lore` | monsters/MonsterLore | type groups → subtypes → monsters-without-subtype; deep links now expand+scroll (fixed) |
| `/rules/general` | rules/Rules | flat full-text flow; search + ▲▼ match nav; sticky search bar; `?index=` scroll+highlight (fixed) |
| `/rules/ability-scores`, `/rules/conditions`, `/rules/feats`, `/rules/races`, `/rules/classes`, `/rules/fighting-styles`, `/rules/wild-magic-surge` | rules/* | conditions version-filtered via `rules` field; feats filter is 2024-only + now version-keyed (`featFilter2024`); classes = expandable cards w/ level selector |
| `/2024/rules/backgrounds`, `/2024/rules/weapon-mastery`, `/2024/rules/maneuvers` | 2024/* | 2024-only content; nav-hidden under 5e but routes still serve under 5e — now show **Only2024ContentNotice** banner when 5e is active |
| `/2024/{spells,monsters/search,monsters/lore,magic-items,rules/classes,rules/races,rules/feats,…}` | → unified routes | legacy redirects |
| unknown | common/NotFound | **catch-all `path="*"`** → "Page not found" StateMessage + "Back to Spells" link (was blank/no-404 in run 1; fixed `ed2f082`) |

### Nav chrome
`NavTop`: links + Monsters/Rules dropdowns + version toggle (two buttons `5e`/`2024`, active = class `active` on `.navTop-version-btn` **and `aria-pressed="true"`** — added `7689fcf`, verified live) + Search button (opens CommandPalette) + Toggle theme (`data-theme` on `<body>`, key `theme`, shared with dnd-campaign-suite). `BackToTop` floating button past scrollY 400. `CommandPalette` mounts on Ctrl/Cmd+K or nav Search; Escape closes.

## Key UI patterns (verified live this run)

- **Deep links (`?index=<entity-index>`)**: universal convention. On cold load the target expands + scrolls (61px navbar offset via `src/data/utils.js` `scrollIntoView`; rules-general clears `61 + stickyBarHeight` instead). **Monster search, monster lore, and rules-general all scroll/expand correctly now** (run 1's three open deep-link bugs are fixed). A target hidden by the lane's *user* filters renders a **DeepLinkHiddenNotice** ("… is hidden by your current filters. Revealing resets them.") with a user-initiated **Reveal** button that resets filters (monsters additionally widen CR/XP caps so the 155k-XP six are uncoverable) then scrolls — verified on all four lanes. **Gap:** targets gated out by *rule version* (a 2024-only spell under 5e, or a 2024-only equipment item under 5e) are a **silent no-op** — no notice (see Blocked).
- **Filter persistence**: every lane writes its filter to localStorage on change (versioned keys for spells/races/feats; unversioned for monsters/magic-items/equipment). `sanitizeFilter` repairs missing/null fields; malformed JSON is caught+logged+defaulted. URL params take precedence over stored state on load for spells (`src/utils/filterUrl.js`).
- **Bookmark-filter-parity** (`385f630`): magic-items and equipment now share the monster lane's 3-option bookmark `<select>` (All / Bookmarked Only=`'true'` / Not Bookmarked=`'false'`) via `src/utils/bookmarkedFilter.js` `matchesBookmarkedFilter`. The legacy pre-refactor persisted value `'Bookmarked'` keeps its Bookmarked-Only meaning in the predicate, but **the `<select>` displays "All"** for it (no matching option → browser falls back to index 0) — a display/semantics mismatch on stale state (backlog).
- **Version toggle**: context state + `ruleVersion` localStorage key (raw string, not JSON). Nav items gate via `requiredVersion`. **State bleed is FIXED**: per-version known/prepared lists and filters are independent — marking a spell Known under 5e survives a toggle to 2024 (no data loss), 2024's list stays separate, and filters swap via the `filterKeyLoaded` render-adjust pattern in `Spells.jsx`. The three 2024-only pages render **Only2024ContentNotice** (reads context every render → banner appears under 5e and vanishes live on toggle to 2024, no reload).
- **Copy link (spells)**: success → "Link copied" status (≤2s). Clipboard denial → `copyFailedUrl` state renders a manual-copy fallback (`Couldn't copy the link — copy it manually:` + a readonly, auto-selecting input with the shareable URL). Verified both paths (denial simulated via `Object.defineProperty(navigator.clipboard,'writeText',…reject…)`).
- **Data cache**: in-memory per page load (`useDataCache`); hard reload refetches; no server.
- **Bookmarks**: checkbox per card, `#bookmarked-<index>` stable id; spells versioned key, monsters/items/equipment unversioned.
- **DOMPurify**: all JSON HTML rendered through `src/utils/htmlUtils.js`.

## Coverage

Depth legend: **deep** = happy path + edge/hostile probes with element-level verification; **shallow** = rendered + basic interaction only; **not explored** = untouched. "Verified" = the run that last re-derived the row live.

| Lane | Depth | Verified | Key source paths | Notes |
|---|---|---|---|---|
| Spells | deep | 2026-12-09 (run 2) | src/components/spells/, src/hooks/useSpellFilter.js, useSpellPersistence.js, src/utils/filterUrl.js | reveal flow ✓, copy-link success+fallback ✓, version-gate silent-no-op gap (2024-only spell under 5e), state-bleed FIXED (per-version lists independent), known-marking ✓ |
| Version toggle (cross-cutting) | deep | 2026-12-09 (run 2) | src/context/RuleVersionContext.jsx, src/hooks/useVersionedData.js, src/components/NavTop.jsx | aria-pressed ✓, **state bleed FIXED** (no data loss on toggle), Only2024ContentNotice live-toggle ✓, legacy `/2024/...` redirects ✓ |
| Monster search | deep | 2026-12-09 (run 2) | src/components/monsters/MonsterSearch.jsx, src/hooks/useMonsterFilter.js, useHiddenDeepLinkTarget.js | reveal + **XP-cap widening** ✓ (tarrasque 155k → xpMax 155000, scroll 61), deep-link scroll FIXED, command-palette `?index` ✓, CR/type/size/bookmark filters (run 1) |
| Monster lore | deep | 2026-12-09 (run 2) | src/components/monsters/MonsterLore.jsx, src/utils/monsterGrouping.js | **deep link FIXED** (`?index=dragon` expands Dragon group, scroll 61); type/subtype grouping (run 1) |
| Magic items | deep | 2026-12-09 (run 2) | src/components/magic-items/MagicItems.jsx, src/utils/bookmarkedFilter.js, src/components/2024/magic-items/MagicItems2024FilterForm.jsx | reveal ✓, bookmark-parity 3-option + legacy carve-out ✓ (2/413/415), expand ✓, palette `?index` ✓; **rarity/type dropdowns not separately exercised** |
| Equipment | deep | 2026-12-09 (run 2) | src/components/equipment-items/, src/utils/bookmarkedFilter.js, src/components/equipment-items/EquipmentFilterForm.jsx | reveal ✓, bookmark-parity ✓ (1/288/1), palette `?index` ✓, version-gate silent-no-op gap (2024-only item under 5e); **range filter + weapon-property description panel not re-probed this run** (property-description bug FIXED per `d73be62`) |
| Rules general | deep | 2026-12-09 (run 2) | src/components/rules/RulesSearch.jsx, ruleSearchUtils.js | **`?index=` FIXED** (lands at sticky-bar bottom 129, not hidden); search/highlight/match-nav internals (run 1) |
| Rules: conditions | deep | *(carried — run 1, 2026-12-09)* | src/components/rules/Conditions.jsx | version-adapted Exhaustion; deep link `?index=exhaustion` — not re-probed run 2 |
| Rules: feats | deep | 2026-12-09 (run 2) | src/components/rules/Feats.jsx | **filter-key versioning FIXED** (`featFilter2024` under 2024, stale `featFilter` untouched); 2024 extra filters + name filter (run 1) |
| Rules: classes | deep | *(carried — run 1, 2026-12-09)* | src/components/rules/player-classes/ | 12 class cards, level selector, subclass/major options — not re-probed run 2 |
| Rules: ability scores | shallow | *(carried — run 1)* | src/components/rules/AbilityScores.jsx | renders only |
| Rules: races | shallow | *(carried — run 1)* | src/components/rules/Races.jsx | 20 race cards; version-reload-on-toggle contrast |
| Rules: fighting styles | shallow | *(carried — run 1)* | src/components/rules/FightingStyles.jsx | renders only |
| Rules: wild magic surge | shallow | *(carried — run 1)* | src/components/rules/WildMagicSurge.jsx | renders only |
| 2024: backgrounds | deep | 2026-12-09 (run 2) | src/components/2024/rules/Backgrounds2024.jsx | Only2024ContentNotice ✓ under 5e, h1 ✓; content list (run 1) |
| 2024: weapon mastery | deep | 2026-12-09 (run 2) | src/components/2024/WeaponMastery2024.jsx | **page heading FIXED** (h1 "Weapon Mastery", `c0eda68`); Only2024ContentNotice ✓; content (run 1) |
| 2024: maneuvers | deep | 2026-12-09 (run 2) | src/components/2024/rules/maneuvers/Maneuvers2024.jsx | Only2024ContentNotice ✓ under 5e, h1 ✓; content (run 1) |
| Locations | deep | *(carried — run 1, 2026-12-09)* | src/components/Locations.jsx | 10 cards, expand+`?index=waterdeep`, `.cover-overlay` map — not re-probed run 2 |
| Command palette | deep | 2026-12-09 (run 2) | src/components/common/CommandPalette.jsx, src/hooks/useSearchIndex.js | **`?index` parity FIXED** (monster/item/equipment all carry `?index`; item+equipment expand, monster URL correct); open/close/keyboard/50-cap (run 1) |
| Deep links (cross-cutting) | deep | 2026-12-09 (run 2) | src/hooks/useHiddenDeepLinkTarget.js, src/components/common/DeepLinkHiddenNotice.jsx, src/data/utils.js | reveal-flow matrix ✓ (4 lanes); **cross-version silent-no-op gap** (spells+equipment); monster/lore/rules-general all fixed |
| Persistence & corrupted state | deep | *(carried — run 1)* + 2026-12-09 cleanup | src/utils/localStorage.js, src/hooks/useSpellPersistence.js, useBookmarks.js | list-corruption guard FIXED (`getLocalStorageList`); snapshot/restore hygiene re-exercised this run (15 keys, zero drift) |
| ErrorBoundary / BackToTop / theme | deep | *(carried — run 1)* | src/components/common/ErrorBoundary.jsx, BackToTop.jsx | banana-version throw + **recovery now auto-resets on ruleVersion change** (`b839a05`); BackToTop >400px; theme persists |
| Unknown route | deep | 2026-12-09 (run 2) | src/components/common/NotFound.jsx, src/App.jsx | **catch-all FIXED** — "Page not found" + "Back to Spells"→`/dnd-tools/spells`, nav intact (was blank/no-404 in run 1) |

## Blocked / not verified

- **Cross-version deep links are a silent no-op** (spells + equipment): a 2024-only spell (`?index=arcane-vigor`) under 5e, or a 2024-only equipment item (`?index=potion-of-healing-2024`) under 5e, renders no card and **no DeepLinkHiddenNotice** — zero feedback. Spells: the target is absent from the version-scoped data entirely (`useVersionedData('spells')` returns 341 5e spells; `items.find` → undefined → hook returns null). Equipment: the item IS in `processedItems` but `useHiddenDeepLinkTarget`'s predicate is `(item) => showEquipmentItem(item, filter)` and **omits `filterByRuleVersion`**. NOT filed as a bug: the expected behavior is ambiguous — the shipped Reveal resets *user* filters, which cannot uncover a version-gated target, so firing the existing notice ("hidden by your current filters. Revealing resets them.") would be misleading and its Reveal inert. A correct fix needs a design decision (version-aware notice / "Switch to 2024" action). Recorded in the improvement backlog instead.
- **Legacy `'Bookmarked'` select display**: with a stale pre-refactor `bookmarked:'Bookmarked'` value the filter predicate is correct (Bookmarked-Only semantics) but the `<select>` reads back `"All"` (value matches no option → browser fallback to index 0). Only affects hand-edited/legacy localStorage; not observable through normal UI use.
- **Copy-link clipboard**: success path verified (clipboard writes permitted in the headless profile); denial path verified via a simulated `NotAllowedError`. Real-world clipboard-permission variance (e.g. non-secure contexts) is not testable here.
- **Magic-items rarity/type dropdown filters, equipment range filter, equipment weapon-property description panel**: not re-probed this run (kept lanes' prior coverage; the property-description stale-state bug is FIXED per `d73be62` but not re-derived live).
- **Conditions / classes / locations / races / ability scores / fighting styles / wild-magic-surge**: not re-probed this run — rows carried from run 1 (earlier today); no commits since touch their bug claims, so they remain trustworthy per the event-driven staleness rule.
- **Two-tab divergent versions / storage sync**: still no `storage`-event handling in source; not tested live.

## Improvement backlog

_(live open-items list; `e2e-implement-improvements` removes bullets once resolved. NOT bug files.)_

- **2026-12-09 (run 2) — Cross-version deep links are silent no-ops.** A deep link to content gated out by the active rule version (2024-only spell under 5e, 2024-only equipment item under 5e, and symmetrically a 5e-only item under 2024 where applicable) produces no card, no notice, and no feedback — the opposite of the DeepLinkHiddenNotice feature's stated goal ("eliminate the silent no-op deep link"). Likely files: `src/hooks/useHiddenDeepLinkTarget.js` (hook only sees targets present in `items`), `src/components/equipment-items/EquipmentItems.jsx` (predicate omits `filterByRuleVersion`), `src/components/spells/Spells.jsx` (version-scoped data excludes the target before the hook runs). Suggested approach — needs a design decision, not a one-liner: either (a) extend the hidden-target detection to version-gated targets and render a **version-aware notice** (reuse the `Only2024ContentNotice` pattern: "This content is from the 2024 rules…") with a "Switch rule version" action instead of the filter-reset Reveal, or (b) accept the silence for out-of-version content but add *some* feedback. Do NOT simply add `filterByRuleVersion` to the equipment predicate — that would fire the existing "hidden by your current filters / Revealing resets them" notice whose Reveal cannot uncover a version-gated target, leaving a stuck, misleading notice.
- **2026-12-09 (run 2) — Legacy `'Bookmarked'` filter value displays as "All".** On magic-items and equipment, a stale persisted `bookmarked:'Bookmarked'` filters correctly (Bookmarked-Only) but the `<select>` shows "All", so the control contradicts the list. Likely files: `src/utils/bookmarkedFilter.js`, the lane filter loaders (`MagicItems.jsx` / `EquipmentItems.jsx` initial state). Suggested approach: normalize the legacy value to `'true'` when loading a saved filter (so predicate and select agree), rather than relying on the predicate carve-out alone.
- **2026-12-09 (run 2) — Copy link: "Link copied" can linger over the manual-copy fallback.** `copyLink` in `src/components/spells/Spells.jsx` resets `copyFailedUrl` at the start but never `setCopied(false)`, so a denied retry within 2s of a successful copy shows "Link copied" alongside "Couldn't copy the link — copy it manually:". Suggested fix: `setCopied(false)` at the top of `copyLink`.
