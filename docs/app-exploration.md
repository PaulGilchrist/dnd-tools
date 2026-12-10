# dnd-tools — App Exploration Map

> Live-claims document. Every row was re-derived in the run named in its date column, unless marked *(carried — unverified)*. Trust the live app over stale rows; staleness is event-driven (check `git log --since=<row date>` against the row's source paths before relying on a row for an area you enter).

**Run header — 2026-12-09 (fresh map; no prior `app-exploration.md` existed).**
novelty: first live descent of the corrupted/cold-boot probe battery (malformed JSON filter, wrong-type known-list, `ruleVersion="banana"`, isolated-context cold deep link), rules-general search internals (match counting, shortcut focus-gating, inert `?index=`), monster-lore deep-link matrix (type/subtype/monster × casing × cold/warm), and the command-palette entry-type matrix — **14 bug files filed** (`.opencode/plans/bug-*.md`), plus 12 improvement-backlog entries below.

## App overview

Client-side React SPA (Vite, React Router, Bootstrap 5 + design tokens, DOMPurify for JSON-sourced HTML). **No backend** — all mutable state is `localStorage` on the origin. Served under base path `/dnd-tools/` in dev *and* prod (`http://localhost:5173/dnd-tools/`, `https://paulgilchrist.github.io/dnd-tools/`). Root `/` redirects to `/spells`.

### Routes (src/App.jsx, nav via src/config/navRoutes.js)

| Route | Component | Notes |
|---|---|---|
| `/` | → `/spells` (Navigate) | |
| `/spells` | spells/Spells | version-aware data (`spellFilter`/`spellsKnown`/… keys versioned) |
| `/equipment-items` | equipment-items/EquipmentItems | category filter reveals Range+Property; Property selection shows description panel |
| `/locations` | Locations | expandable cards; "Image" button → `.cover-overlay` fullscreen map |
| `/magic-items` | magic-items/MagicItems | single dataset for both versions; `requiresAttunement` boolean |
| `/monsters/search` | monsters/MonsterSearch | consolidated 636-monster list, version-agnostic; `monsterFilter` NOT versioned |
| `/monsters/lore` | monsters/MonsterLore | type groups → subtypes → monsters-without-subtype; deep links broken (bug file) |
| `/rules/general` | rules/Rules | flat full-text flow; search + ▲▼ match nav |
| `/rules/ability-scores`, `/rules/conditions`, `/rules/feats`, `/rules/races`, `/rules/classes`, `/rules/fighting-styles`, `/rules/wild-magic-surge` | rules/* | conditions version-filtered via `rules` field; feats get extra 2024 filters; classes = expandable cards w/ level selector |
| `/2024/rules/backgrounds`, `/2024/rules/weapon-mastery`, `/2024/rules/maneuvers` | 2024/* | 2024-only content; nav-hidden under 5e but **routes still serve under 5e** (no gate) |
| `/2024/{spells,monsters/search,monsters/lore,magic-items,rules/classes,rules/races,rules/feats,…}` | → unified routes | legacy redirects, all verified working |
| unknown | *(nothing)* | blank `.main-content`, nav stays — no 404 (backlog) |

### Nav chrome
`NavTop`: links + Monsters/Rules dropdowns + version toggle (two buttons `5e`/`2024`, active = class `active` on `.navTop-version-btn`, **no aria-pressed**) + Search button (opens CommandPalette) + Toggle theme (`data-theme` on `<body>`, key `theme`, shared with dnd-campaign-suite; verified dark↔light persists). `BackToTop` floating button appears past scrollY 400, unmounts at top (verified). `CommandPalette` mounts on Ctrl/Cmd+K or nav Search; Escape closes; Ctrl+K toggles.

## Key UI patterns (verified live this run)

- **Filter persistence**: every lane writes its filter object to localStorage on change (versioned keys for spells/races/feats-2024-only; unversioned for monsters/magic-items/equipment). `sanitizeFilter` repairs missing/null fields on read; malformed JSON is caught+logged and defaults applied (verified with `not json{{{`). Filters persist across reloads and **silently affect deep links** (see backlog #2).
- **Deep links**: `?index=<entity-index>` is the universal convention. Spells/equipment/magic-items/conditions/classes expand+scroll (61px navbar offset via `src/data/utils.js` `scrollIntoView`, 300ms delayed). Monster search expands but **does not scroll on cold load** (race — bug file). Monster lore **never** expands from URL (bug file). Rules general writes `?index=` on click but nothing consumes it (bug file).
- **Version toggle**: context state + `ruleVersion` localStorage key; nav items gate via `requiredVersion`; data via `useVersionedData` (throws on unknown version → ErrorBoundary). **Known spell state/filter do NOT reload on toggle** (state-bleed bug file — includes demonstrated data loss).
- **Data cache**: in-memory per page load (`useDataCache`); hard reload refetches; no server.
- **Bookmarks**: checkbox per card, `#bookmarked-<index>` stable id; spells versioned key, monsters/items/equipment unversioned.
- **Card expansion**: nested duplicate ids (wrapper `div[id=<index>]` + inner `.card[id=<index>]`) — invalid HTML, harmless to `getElementById` (first wins, same position).
- **DOMPurify**: all JSON HTML rendered through `src/utils/htmlUtils.js`.

## Coverage

Depth legend: **deep** = happy path + edge/hostile probes with element-level verification; **shallow** = rendered + basic interaction only; **not explored** = untouched.

| Lane | Depth | Verified | Key source paths | Notes |
|---|---|---|---|---|
| Spells | deep | 2026-12-09 | src/components/spells/, src/hooks/useSpellFilter.js, useSpellPersistence.js, src/components/common/SpellDetails.jsx | name/class/level/casting-time/status filters, empty state+reset, known↔prepared cascade (prepared implies known; unmarking known unprepares), versioned keys, deep link expand+scroll (elTop=61), Copy link NOT tested (clipboard perms) |
| Version toggle (cross-cutting) | deep | 2026-12-09 | src/context/RuleVersionContext.jsx, src/hooks/useVersionedData.js, src/components/NavTop.jsx | nav gating, legacy redirects ✓, per-version data ✓, **state bleed + data loss bug**, `ruleVersion="banana"` → ErrorBoundary w/ recoverable-but-order-dependent flow |
| Monster search | deep | 2026-12-09 | src/components/monsters/MonsterSearch.jsx, src/hooks/useMonsterFilter.js, src/components/2024/monsters/ | CR×type×size×bookmarked combos, bookmarks+filter, stat blocks (legendary/lair render), deep-link scroll race bug, size exact-match bug, Not-Bookmarked inverted bug, CR parseInt bug, environment filter vestigial (removed deliberately, commit 33a6b96) |
| Monster lore | deep | 2026-12-09 | src/components/monsters/MonsterLore.jsx, src/utils/monsterGrouping.js, src/components/2024/monsters/SubtypeCard.jsx | type groups, subtypes w/ 2024 tags, monsters-without-subtype expand to full stat blocks, deep-link matrix all broken (bug file), `monsterLoreFilter` key vestigial |
| Magic items | shallow | 2026-12-09 | src/components/magic-items/MagicItems.jsx, src/components/adapters/magicItemAdapters.js | attunement filter verified vs data (194/415), name+bookmarked filters, bookmark persistence, deep link expand+scroll ✓, dedupe-by-index observed; **rarity/type dropdowns + expand-card click not exercised** |
| Equipment | shallow | 2026-12-09 | src/components/equipment-items/, src/components/equipment-items/WeaponPropertyDescription.jsx | category→dynamic Range/Property filters, property description stale-state bug, Longsword expand w/ 2024 Weapon Mastery ✓, deep link ✓ (filter-exclusion caveat); **range filter + bookmark flow not exercised** |
| Rules general | deep | 2026-12-09 | src/components/rules/RulesSearch.jsx, RuleSearchItem.jsx, ruleSearchUtils.js | search+highlight (9 marks/1 item), match counter, ▲▼ nav steps distinct elements, double-count bug (name+desc), shortcuts focus-gated bug (+Alt+J types "j"), Escape-while-blurred clears, inert `?index=` bug |
| Rules: conditions | deep | 2026-12-09 | src/components/rules/Conditions.jsx | version-adapted Exhaustion (5e 1179 chars vs 2024 576), deep link `?index=exhaustion` expands+scrolls, survives mid-session toggle |
| Rules: feats | deep | 2026-12-09 | src/components/rules/Feats.jsx | 2024 extra filters (type/repeatable/minLevel/abilityScore) verified; name filter 71→3 for "ele"; 5e mode has no filters (by design) |
| Rules: classes | deep | 2026-12-09 | src/components/rules/player-classes/ | 12 class cards, expand→`?index=wizard`, Core Traits/Major Options (Abjurer…)/Level Progression (selector buttons 1–20, level-5 wizard slots+feats verified)/Multiclassing |
| Rules: ability scores | shallow | 2026-12-09 | src/components/rules/AbilityScores.jsx | renders only |
| Rules: races | shallow | 2026-12-09 | src/components/rules/Races.jsx | renders 20 race cards; wrong-type `racesFilter` category degrades gracefully; version-reload-on-toggle pattern lives here (the correct contrast to Spells) |
| Rules: fighting styles | shallow | 2026-12-09 | src/components/rules/FightingStyles.jsx | renders only |
| Rules: wild magic surge | shallow | 2026-12-09 | src/components/rules/WildMagicSurge.jsx | renders only |
| 2024: backgrounds | shallow | 2026-12-09 | src/components/2024/rules/Backgrounds2024.jsx | renders list; `/2024/backgrounds` redirect ✓; serves under 5e (no gate — backlog) |
| 2024: weapon mastery | shallow | 2026-12-09 | src/components/2024/WeaponMastery2024.jsx | renders Cleave/Graze/…; **no page heading** (backlog); redirect ✓; serves under 5e |
| 2024: maneuvers | shallow | 2026-12-09 | src/components/2024/rules/maneuvers/Maneuvers2024.jsx | renders Battle Master intro; redirect ✓; serves under 5e |
| Locations | deep | 2026-12-09 | src/components/Locations.jsx | 10 cards, expand+`?index=waterdeep`, Image button → `.cover-overlay` modal, waterdeep map loads (naturalWidth 6429), all 7 location images verified on disk |
| Command palette | deep | 2026-12-09 | src/components/common/CommandPalette.jsx, src/hooks/useSearchIndex.js | open via button+Ctrl/Cmd+K, Escape close, 50-result cap, "No matches" state, version-aware index (melf 5e-miss/2024-hit), ArrowDown+Enter, spell deep link ✓ end-to-end, **monster/item/equipment paths lack ?index (bug file)** |
| Deep links (cross-cutting) | deep | 2026-12-09 | — | matrix: spells ✓ / magic-items ✓ / equipment ✓ (unless filter excludes) / conditions ✓ / classes ✓ / monsters expand-but-no-scroll / lore ✗ / rules-general ✗; isolated-context cold boot ✓ (empty localStorage → defaults, 5e active) |
| Persistence & corrupted state | deep | 2026-12-09 | src/utils/localStorage.js, src/hooks/useSpellPersistence.js, useBookmarks.js | filters/bookmarks/theme survive reload; malformed JSON → console.error + defaults + re-save ✓; wrong-type list → char-spread corruption bug; wrong-type filter value → graceful |
| ErrorBoundary / BackToTop / theme | deep | 2026-12-09 | src/components/common/ErrorBoundary.jsx, BackToTop.jsx | banana-version throw caught w/ message+Try again; recovery order-sensitive (backlog); BackToTop >400px show/≤400 unmount ✓; theme toggle persists ✓ |
| Unknown route | shallow | 2026-12-09 | src/App.jsx | blank main area, nav intact, no 404 state (backlog #1) |

## Blocked / not verified

- **Copy link button** (`/spells`): clipboard write in headless without permissions — the code's `catch {}` is silent by design; could not confirm the "Link copied" feedback or failure behavior. (Backlog #10.)
- **Native validation bubble** on Enter with pattern-invalid name filter value (`bigby's` → `validity.valid=false`, `validationMessage="Please match the requested format."` confirmed; whether a bubble actually renders is not observable via Playwright). No navigation occurred. (Backlog #9.)
- **ErrorBoundary from a non-version render crash**: only triggered via `ruleVersion="banana"`; did not force arbitrary component crashes.
- **Two-tab divergent versions / storage sync**: no `storage` event handling observed in source; not tested live.
- **Print stylesheet**: not tested via `browser_emulate_media` (plans mention a print stylesheet; existence unconfirmed this run).
- **Diacritics/soft hyphens in palette & name filters**: data names are pure ASCII (verified by scan), so only the user-input side is at risk; not probed beyond the apostrophe case.
- **Magic-items rarity/type dropdowns, equipment range filter, equipment bookmark flow**: not exercised (kept lanes at "shallow" accordingly).

## Improvement backlog

_(live open-items list; `e2e-implement-improvements` removes bullets once resolved. NOT bug files.)_

- **(2026-12-09) No 404/catch-all route** — unknown URLs (`/dnd-tools/this-route-does-not-exist`) render a completely blank `.main-content` (innerHTML length 0) with nav intact. Add `path="*"` → StateMessage("Page not found") + link home. `src/App.jsx`.
- **(2026-12-09) Deep links ignore active filters** — a persisted filter that excludes the `?index=` target makes the deep link a silent no-op (observed on /monsters/search CR-max-2 hiding a CR-17 dragon; /equipment-items Property=Finesse hiding Longsword; /spells name-filter hiding Wall of Fire). Consider: on cold load with `?index=`, reset filters (or union them with the target), or render a "target hidden by current filters — reveal/reset" notice. Lanes: Spells.jsx, MonsterSearch.jsx, EquipmentItems.jsx, MagicItems.jsx.
- **(2026-12-09) ErrorBoundary recovery is order-dependent and leaks internals** — after `ruleVersion="banana"` → error page, clicking 5e in the nav does NOT clear it (boundary keeps `state.error`; children never re-render); only "Try again" *after* the version fix recovers. Also shows raw message `Entity "spells" does not support rule version "banana"`. Consider resetting error state when `ruleVersion` changes (key the boundary or listen to context), and friendlier copy. `src/components/common/ErrorBoundary.jsx`, `src/hooks/useVersionedData.js`.
- **(2026-12-09) Vestigial filter code** — `useMonsterFilter.js` still implements the environment filter (UI removed deliberately in commit 33a6b96; `monsterFilter.environment` key persists); `MonsterLore.jsx` seeds unused `monsterLoreFilter`; `RulesSearch.jsx` sets `matchText: item.desc` (field doesn't exist). Delete or wire up.
- **(2026-12-09) Scroll-position inconsistency** — MonsterSearch deep-link/warm-scroll uses `block:'center'`; every other lane uses the 61px navbar-offset util. Pick one (the util) — also fixes the monster race if the effect is keyed on loading state (see bug file).
- **(2026-12-09) Duplicate nested DOM ids** — list wrappers and inner cards share `id=<index>` (spells, monsters, equipment; verified count=2 for `fire-bolt`/`adult-black-dragon`). Invalid HTML; breaks any future `querySelectorAll('#id')`-based tooling. Drop the id from one level.
- **(2026-12-09) Version toggle lacks ARIA state** — active version is class-only (`.navTop-version-btn.active`); no `aria-pressed`/`role`. Add `aria-pressed` or a radiogroup. `src/components/NavTop.jsx`.
- **(2026-12-09) WeaponMastery2024 has no page heading** — Backgrounds/Maneuvers render titles; Weapon Mastery starts straight at "Cleave". Add an `<h1/h2>`. `src/components/2024/WeaponMastery2024.jsx`.
- **(2026-12-09) Name-filter `pattern="[A-Za-z ]+"` contradicts actual matching** — filtering happily matches apostrophes ("Bigby's" → 1 card) but the input goes `validity.valid=false`; Enter triggers a blocked implicit submission (bubble unverified). Present in SpellFilter/NameInput/EquipmentFilterForm. Either widen the pattern or add `onSubmit={e => e.preventDefault()}` + `noValidate`.
- **(2026-12-09) "Copy link" fails silently** — `catch { /* clipboard unavailable */ }` gives no feedback when clipboard write is denied. Show a fallback (selectable text / toast). `src/components/spells/Spells.jsx` (~line 72).
- **(2026-12-09) Bookmark-filter option parity** — magic-items/equipment offer only All/Bookmarked; monsters offer All/Bookmarked Only/Not Bookmarked (and "Not Bookmarked" is broken — see bug file). Decide one pattern and apply consistently after the monster fix.
- **(2026-12-09) 2024-only routes serve under 5e** — `/2024/rules/*` render full 2024 content while the nav says 5e and hides the items (verified with Backgrounds). Either gate/redirect when `ruleVersion==='5e'`, or add a "2024-only content" banner so the state isn't silently inconsistent. `src/App.jsx` routes + `RuleVersionContext`.
- **(2026-12-09) Duplicate weapon-property header on /equipment-items** — `EquipmentFilterForm.jsx` renders a bare header-only `.weapon-property-description` div (a leftover from refactor `65e878a`; the description logic moved to `WeaponPropertyDescription.jsx`, whose bordered `.equipmentItems-weapon-property-description` panel renders below), so selecting a property shows the bold header twice. Removal is locked by an `EquipmentFilterForm.test.jsx` test asserting the block — decide whether the bare header is intentional before deleting. (Found while fixing `.opencode/plans/resolved/bug-weapon-property-description-stale.md`.)