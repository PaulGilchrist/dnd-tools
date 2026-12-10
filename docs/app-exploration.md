# dnd-tools — App Exploration Map

> Live-claims document. Every row was re-derived in the run named in its date column, unless marked *(carried — unverified)*. Trust the live app over stale rows; staleness is event-driven (check `git log --since=<row date>` against the row's source paths before relying on a row for an area you enter).

**Run header — 2026-12-10 (run 3; built on run 2's map).**
novelty: first live descent of the **races lane** (both versions — deep links, expand, subraces, toggle-swap), the **feats lane's cross-version deep-link behavior**, the **magic-items & equipment filter vocabularies** (rarity/type/category/range/property dropdowns vs data ground truth), **command-palette hostile queries** (soft hyphen, ligature, emoji, RTL, 200-char, whitespace-only), the **two-tab divergent-version probe** (shared-context tabs), the **legacy-'Bookmarked' normalization** and **copy-link copied-reset** (the two other post-map commits), and the **print stylesheet** (emulated media). Also descended the three previously-shallow reference pages (ability scores, fighting styles, wild magic surge) to data-verified depth. **Result: 3 bug files** — feats cross-version deep-link silent no-op; races deep links case/version-sensitive (app-generated URLs don't round-trip); magic-items Type filter missing Potion/Shield + dead Artifact option. **6 improvement-backlog entries added.** All three post-map improvement commits (`de006d2` version-gated notice, `b9aaff2` legacy-bookmark normalization, `b53f6ed` copy-link copied-reset) re-verified live this run — run 2's three backlog entries are confirmed implemented.

## App overview

Client-side React SPA (Vite, React Router, Bootstrap 5 + design tokens, DOMPurify for JSON-sourced HTML). **No backend** — all mutable state is `localStorage` on the origin. Served under base path `/dnd-tools/` in dev *and* prod (`http://localhost:5173/dnd-tools/`, `https://paulgilchrist.github.io/dnd-tools/`). Root `/` redirects to `/spells`.

### Routes (src/App.jsx, nav via src/config/navRoutes.js)

| Route | Component | Notes |
|---|---|---|
| `/` | → `/spells` (Navigate) | |
| `/spells` | spells/Spells | version-aware data (341 5e / 394 2024 spells — card counts verified run 3); Copy-link share row w/ manual-copy fallback + copied-reset (`b53f6ed`); VersionGatedContentNotice for cross-version `?index=` |
| `/equipment-items` | equipment-items/EquipmentItems | category filter reveals Range+Property; Property selection shows description panel (live-updating); 3-option bookmark filter; version-gated (289 cards under EITHER version — each hides the other's Potion of healing) |
| `/locations` | Locations | expandable cards; "Image" button → `.cover-overlay` fullscreen map |
| `/magic-items` | magic-items/MagicItems | single dataset for both versions (415 items); `requiresAttunement` boolean; 3-option bookmark filter; Type dropdown vocabulary diverges from data (bug filed run 3) |
| `/monsters/search` | monsters/MonsterSearch | consolidated 636-monster list, version-agnostic; `monsterFilter` NOT versioned |
| `/monsters/lore` | monsters/MonsterLore | type groups → subtypes → monsters-without-subtype; deep links expand+scroll |
| `/rules/general` | rules/Rules | flat full-text flow; search + ▲▼ match nav; sticky search bar; `?index=` scroll+highlight |
| `/rules/ability-scores`, `/rules/conditions`, `/rules/feats`, `/rules/races`, `/rules/classes`, `/rules/fighting-styles`, `/rules/wild-magic-surge` | rules/* | conditions version-filtered via `rules` field; feats filter is 2024-only + version-keyed (`featFilter2024`); classes = expandable cards w/ level selector; ability-scores/fighting-styles/wild-magic-surge are static 5e-content pages shown under BOTH versions (no version note — backlog) |
| `/2024/rules/backgrounds`, `/2024/rules/weapon-mastery`, `/2024/rules/maneuvers` | 2024/* | 2024-only content; nav-hidden under 5e but routes still serve under 5e — show **Only2024ContentNotice** banner when 5e is active |
| `/2024/{spells,monsters/search,monsters/lore,magic-items,rules/classes,rules/races,rules/feats,…}` | → unified routes | legacy redirects |
| unknown | common/NotFound | catch-all `path="*"` → "Page not found" StateMessage + "Back to Spells" link |

### Nav chrome
`NavTop`: links + Monsters/Rules dropdowns + version toggle (two buttons `5e`/`2024`, active = class `active` on `.navTop-version-btn` **and `aria-pressed="true"`**) + Search button (opens CommandPalette) + Toggle theme (`data-theme` on `<body>`, key `theme`). `BackToTop` floating button past scrollY 400. `CommandPalette` mounts on Ctrl/Cmd+K or nav Search; Escape closes.

## Key UI patterns (verified live this run unless noted)

- **Deep links (`?index=<entity-index>`)**: universal convention. On cold load the target expands + scrolls (61px navbar offset via `src/data/utils.js` `scrollIntoView`; rules-general clears `61 + stickyBarHeight` instead). Targets hidden by the lane's *user* filters render **DeepLinkHiddenNotice** with a Reveal button. Targets that exist only in the *sibling rule version* render **VersionGatedContentNotice** ("…is from the 2024 rules. The app is set to 5e…" + "Switch to 2024") on **spells and equipment** — switch goes through the RuleVersionContext setter and the target then expands + scrolls (verified run 3 on both lanes: `arcane-vigor` settled at top 61 after ~2.1s; `potion-of-healing-2024` at 61 after ~2.8s over a 15k-px scroll). **Gaps (run 3):** feats cross-version links are a silent no-op (bug filed); races deep links are case/version-sensitive (bug filed); races cross-version links can never resolve (2024 races lack an `index` field — upstream).
- **Filter persistence**: every lane writes its filter to localStorage on change (versioned keys for spells/races/feats; unversioned for monsters/magic-items/equipment). `sanitizeFilter` repairs missing/null fields; malformed JSON is caught+logged+defaulted. URL params take precedence over stored state on load for spells (`src/utils/filterUrl.js`).
- **Legacy-'Bookmarked' normalization** (`b9aaff2`, verified run 3): all four bookmark-filter lanes (monsters via `useMonsterFilter.js:43`, magic-items, equipment, and the shared `SelectFilter` display) run `normalizeBookmarkedFilterValue` at filter load — a stale persisted `'Bookmarked'` loads to select value `'true'` (Bookmarked Only) and the mount-time save persists it (verified live on magic-items: seeded `'Bookmarked'` → select shows "Bookmarked Only", list filters to 0, storage rewritten to `"bookmarked":"true"`).
- **Bookmark-filter-parity** (`385f630`): magic-items and equipment share the monster lane's 3-option bookmark `<select>` (All / Bookmarked Only=`'true'` / Not Bookmarked=`'false'`) via `src/utils/bookmarkedFilter.js`.
- **Version toggle**: context state + `ruleVersion` localStorage key (RAW string, not JSON). Nav items gate via `requiredVersion`. Per-version lists/filters are independent (state-bleed fixed `45543c2`). The three 2024-only pages render **Only2024ContentNotice** live. **Cross-tab (run 3):** there is NO `storage`-event handling — two default-context tabs silently diverge (one tab's toggle writes `ruleVersion`, the other keeps its in-memory version until reload, then adopts the written value); see backlog.
- **Copy link (spells)**: success → "Link copied" (≤2s). Denial → manual-copy fallback. Copied status is cleared at the START of each attempt (`b53f6ed`) — verified run 3: success → simulated denial → fallback renders with NO stale "Link copied" lingering.
- **Copy-link share row (spells)**: button `role=button[name="Copy link"]`.
- **Data cache**: in-memory per page load (`useDataCache`); hard reload refetches; no server.
- **Bookmarks**: checkbox per card, `#bookmarked-<index>` stable id; spells versioned key, monsters/items/equipment unversioned.
- **DOMPurify**: all JSON HTML rendered through `src/utils/htmlUtils.js`.
- **Equipment version gating** (`filterByRuleVersion` in EquipmentItems.jsx): untagged items show in both versions; `rules`-tagged items show only in their version, EXCEPT `equipment_category === 'Tools'` which always shows (33 of the 34 2024-tagged items are Tools). Net effect: 289 cards under either version (each hides exactly one Potion of healing).
- **Print stylesheet** (`src/styles/print.css`, run 3): under emulated print media the navbar and all forms hide (`display:none`), cards/body go white with black ink, root font drops to 12px, `break-inside: avoid` on cards. Verified via computed styles on /spells.

## Coverage

Depth legend: **deep** = happy path + edge/hostile probes with element-level verification; **shallow** = rendered + basic interaction only; **not explored** = untouched. "Verified" = the run that last re-derived the row live.

| Lane | Depth | Verified | Key source paths | Notes |
|---|---|---|---|---|
| Spells | deep | 2026-12-10 (run 3) | src/components/spells/, src/hooks/useSpellFilter.js, useSpellPersistence.js, src/utils/filterUrl.js | **VersionGatedContentNotice verified** (arcane-vigor under 5e → switch → expand+scroll 61) — run 2's "silent-no-op gap" is FIXED; copy-link copied-reset verified; reveal flow + state-bleed fix carried (run 2) |
| Version toggle (cross-cutting) | deep | 2026-12-10 (run 3) | src/context/RuleVersionContext.jsx, src/hooks/useVersionedData.js, src/components/NavTop.jsx | races-list live-swap on toggle ✓ (run 3); **two-tab divergence probed** (no storage sync; reload adopts other tab's write — backlog); aria-pressed + Only2024ContentNotice + redirects carried (run 2) |
| Monster search | deep | 2026-12-09 (run 2) | src/components/monsters/MonsterSearch.jsx, src/hooks/useMonsterFilter.js, useHiddenDeepLinkTarget.js | reveal + XP-cap widening ✓, deep-link scroll ✓, CR/type/size/bookmark filters ✓ (runs 1–2); legacy-bookmark normalize now also wired at load (`useMonsterFilter.js:43`, grep-verified run 3; mechanism live-verified via magic-items) |
| Monster lore | deep | 2026-12-09 (run 2) | src/components/monsters/MonsterLore.jsx, src/utils/monsterGrouping.js | deep link expands+scroll ✓; type/subtype grouping ✓ |
| Magic items | deep | 2026-12-10 (run 3) | src/components/magic-items/MagicItems.jsx, src/utils/bookmarkedFilter.js, src/components/2024/magic-items/MagicItems2024FilterForm.jsx | **rarity/type dropdowns exercised**: Rarity=common→54 ✓ data; Type=Ring→23 ✓; **Type filter missing Potion(28)/Shield(5) + dead Artifact option — bug filed**; legacy-bookmark normalize ✓; reveal/expand/palette carried (run 2) |
| Equipment | deep | 2026-12-10 (run 3) | src/components/equipment-items/, src/utils/bookmarkedFilter.js, src/components/equipment-items/EquipmentFilterForm.jsx | **range filter ✓** (Melee 28/Ranged 9 = data), **property filter ✓** (Finesse 6/Heavy 7 = data), **description panel live-updates on property switch ✓** (`d73be62` re-derived), category vocabulary complete ✓, 289-card version-gating explained ✓; VersionGatedContentNotice ✓ (potion-of-healing-2024) |
| Rules general | deep | 2026-12-09 (run 2) | src/components/rules/RulesSearch.jsx, ruleSearchUtils.js | `?index=` lands at sticky-bar bottom ✓; search/highlight/match-nav ✓ |
| Rules: conditions | deep | *(carried — run 1, 2026-12-09)* | src/components/rules/Conditions.jsx | version-adapted Exhaustion; `?index=exhaustion` — no commits since; trustworthy per event-driven rule |
| Rules: feats | deep | 2026-12-10 (run 3) | src/components/rules/Feats.jsx, src/components/2024/feats/ | in-version `?index=` ✓ (boon-of-fate expands); **cross-version deep link silent no-op both directions — bug filed**; **2024 branch renders NO `<h1>`/page-header** (5e branch does — backlog); 42 duplicate wrapper ids under 5e (backlog); filter-key versioning ✓ (run 2) |
| Rules: classes | deep | *(carried — run 1, 2026-12-09)* | src/components/rules/player-classes/ | 12 class cards, level selector, subclass/major options — no commits since |
| Rules: races | deep | 2026-12-10 (run 3) | src/components/rules/Races.jsx, RaceItem.jsx, src/components/2024/rules/races/ | **was shallow — descended**: 10 cards per version ✓, expand writes `?index=` ✓, 5e deep link ✓ (top 61), 2024 exact-case deep link ✓, Dragonborn-2024 subraces render (10 × `.subrace-item`) + 5 traits ✓, live version-swap on toggle ✓; **deep links case/version-sensitive — bug filed**; 10 duplicate wrapper ids under 5e (backlog) |
| Rules: ability scores | deep | 2026-12-10 (run 3) | src/components/rules/AbilityScores.jsx, AbilityScore.jsx | **was shallow**: 6 cards = data ✓, expand works (`.card.active` w/ 3.1k body; inner card carries no id — wrapper-only), no `?index=` support (no internal link generators — consistency note only), console clean; shown under BOTH versions with 5e content (backlog) |
| Rules: fighting styles | deep | 2026-12-10 (run 3) | src/components/rules/FightingStyles.jsx | **was shallow**: 13 items = data ✓ (incl. Blessed/Druidic Warrior, Superior Technique), flat list (no expand), 8 ids contain spaces (no deep links exist — latent), console clean; shown under BOTH versions (backlog) |
| Rules: wild magic surge | deep | 2026-12-10 (run 3) | src/components/rules/WildMagicSurge.jsx | **was shallow**: 25-row table = data ✓, headers d100/Duration/Effect ✓, console clean; 5e table shown under 2024 while the 2024 table lives nested in Sorcerer major options (backlog) |
| 2024: backgrounds | deep | 2026-12-09 (run 2) | src/components/2024/rules/Backgrounds2024.jsx | Only2024ContentNotice ✓ under 5e; content ✓ |
| 2024: weapon mastery | deep | 2026-12-09 (run 2) | src/components/2024/WeaponMastery2024.jsx | page heading ✓ (`c0eda68`); Only2024ContentNotice ✓; content ✓ |
| 2024: maneuvers | deep | 2026-12-09 (run 2) | src/components/2024/rules/maneuvers/Maneuvers2024.jsx | Only2024ContentNotice ✓ under 5e; content ✓ |
| Locations | deep | *(carried — run 1, 2026-12-09)* | src/components/Locations.jsx | 10 cards, expand+`?index=waterdeep`, `.cover-overlay` map — no commits since |
| Command palette | deep | 2026-12-10 (run 3) | src/components/common/CommandPalette.jsx, src/hooks/useSearchIndex.js | **hostile-query class added**: whitespace-only = empty ✓, soft-hyphen/ligature/emoji/RTL/200-char → clean "No matches" ✓, zero console errors ✓, Escape ✓, empty-query shows first 50 ✓; `?index` parity + keyboard + 50-cap carried (runs 1–2); **silent 50-cap with no overflow hint (dragon: 55→50) — backlog** |
| Deep links (cross-cutting) | deep | 2026-12-10 (run 3) | src/hooks/useHiddenDeepLinkTarget.js, useVersionGatedDeepLinkTarget.js, src/components/common/VersionGatedContentNotice.jsx, src/data/utils.js | version-gated notice ✓ on spells+equipment (run 3, previously a gap); reveal-flow matrix ✓ (run 2); **feats no-op + races case-sensitivity — bugs filed run 3** |
| Persistence & corrupted state | deep | 2026-12-10 (run 3) | src/utils/localStorage.js, src/hooks/useSpellPersistence.js, useBookmarks.js, src/utils/bookmarkedFilter.js | legacy-'Bookmarked' normalize verified live ✓; two-tab shared-storage probe ✓ (no sync — backlog); list-corruption guard + snapshot/restore hygiene carried (runs 1–2) |
| ErrorBoundary / BackToTop / theme | deep | *(carried — run 1)* | src/components/common/ErrorBoundary.jsx, BackToTop.jsx | banana-version throw + auto-reset on ruleVersion change; BackToTop >400px; theme persists |
| Unknown route | deep | 2026-12-09 (run 2) | src/components/common/NotFound.jsx, src/App.jsx | catch-all "Page not found" + "Back to Spells" ✓ |
| Print layout | shallow | 2026-12-10 (run 3) | src/styles/print.css | computed styles under emulated print media on /spells: navbar+forms hidden, white bg, 12px root, break-inside avoid — only 1 page probed, no real PDF/page-break inspection |

## Blocked / not verified

- **Races cross-version deep links can never resolve**: 2024 races have no `index` field (0 of 10) and the 2024 branch matches on `name`, so a 5e-style `?index=half-elf` under 2024 (or any index-shaped value) silently fails regardless of the case-sensitivity fix — upstream dnd-campaign-suite should add `index` to `2024/races.json`. (Known since run 2; re-confirmed in data run 3. The case-sensitivity bug filed this run is the separable, fixable-here half.)
- **Real-world clipboard-permission variance** (non-secure contexts etc.) not testable in the headless profile — success + simulated-denial paths verified (runs 2–3).
- **Print output quality**: only computed styles under `browser_emulate_media({media:'print'})` were checked (one page); actual PDF rendering, page-break behavior with long stat blocks, and the other 20+ routes are unverified.
- **Conditions / classes / locations rows**: carried from run 1 (2026-12-09) — no commits since touch their source paths, so trustworthy per the event-driven staleness rule; not re-probed run 3.
- **Magic-items "varies"/compound rarity values** (14 items): exact-match rarity filtering excludes them from every rarity bucket by design; whether they SHOULD be rarity-filterable is an upstream data-normalization question (noted in the filed bug), not testable as app behavior.

## Improvement backlog

_(live open-items list; `e2e-implement-improvements` removes bullets once resolved. NOT bug files.)_

- **(2026-12-10, run 3) The equipment Property filter lacks the data's "Special" option.** `lance` and `net` carry a `Special` weapon property that has no dropdown option (`EquipmentFilterForm.jsx` property list is the standard 10). Minor — both items are reachable via their other property (Reach/Thrown) or All — but a data-derived option list (as suggested for magic items' Type filter) would close the whole class.