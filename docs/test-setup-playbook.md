# dnd-tools — Test Setup Playbook

Durable setup recipes, reliable selectors, data quirks, and pitfalls for exploring/testing this app. (Live app-state claims belong in `docs/app-exploration.md`; this file is mechanics that don't age.)

## Setup recipes

- **Dev server**: `npm run dev` with `background: true` (Vite never self-exits). Probe health: `for i in 1 2 3 4 5; do curl -sf --max-time 3 -o /dev/null http://localhost:5173/dnd-tools/ && break; sleep 2; done`. Kill chain must use `;` not `&&` (`pkill` exits 1 when nothing matches): `pkill -9 -f "vite" 2>/dev/null; lsof -ti :5173 2>/dev/null | xargs kill -9 2>/dev/null; echo done`.
- **Base path is always `/dnd-tools/`** — dev and prod alike. `http://localhost:5173/` alone is NOT the app. Every deep link needs the prefix: `http://localhost:5173/dnd-tools/spells?index=fire-bolt`.
- **Data ground truth**: `public/data/*.json` (5e) and `public/data/2024/*.json` (2024); `public/data/monsters.json` is the CONSOLIDATED 636-monster list (no `rules` tags — monster search is version-agnostic); `public/data/magic-items.json` is a single shared dataset (no 2024 variant; attunement is the boolean `requiresAttunement`, NOT an `attunement` string field). `public/images/` (647 files) is repo-owned, NOT synced by `scripts/sync-data.mjs`. Never edit `public/data/` (one-way sync from dnd-campaign-suite).
- **Corrupted-state probes**: set values via `page.evaluate(() => localStorage.setItem(...))` then `browser_navigate` (full reload) — SPA navigation does not re-run mount-time state initializers.
- **Cold-boot with empty localStorage**: `browser_tabs({action:"new", url:..., isolatedContext:"<name>"})` gives a fresh storage partition; close it afterwards (`action:"close", index:N`, then `select` back to tab 0).
- **localStorage hygiene**: keys are registered in `src/utils/localStorage.js` (`LOCAL_STORAGE_KEYS`); versioned variants append `2024` (`getVersionedStorageKey`). The MCP browser profile is PERSISTENT and shares the `localhost:5173` origin with other local apps (foreign keys observed: `encounterFilter`, `namesFilter`, `namesBookmarked`) — snapshot before mutating, restore exactly, never `localStorage.clear()`.

## Reliable selectors (verified 2026-12-09)

- **Nav version buttons**: `role=button[name="5e"]` / `role=button[name="2024"]`; active state = class `active` on `.navTop-version-btn` (no aria-pressed). Nav Search button: `role=button[name="Search"]`; theme: `role=button[name="Toggle theme"]`.
- **Stable element ids**: list entries are wrapped in `<div id="<entity-index>">` (spell/monster/equipment/magic-item indices use hyphens for spells/monsters, UNDERSCORES for magic items e.g. `bag_of_holding`, `cloak_of_displacement`). Bookmark checkbox: `#bookmarked-<index>`. Filter inputs: `#name`, `#levelMin`, `#levelMax`, `#challengeRatingMin`, `#challengeRatingMax`, `#xpMin`, `#xpMax`, `#type`, `#size` (monster selects have no ids — use the label-adjacent `select` or snapshot refs).
- **Expanded card**: `.card.active` (also `.outer.card.active` for lore groups); deep-link scroll target lands at `getBoundingClientRect().top === 61` (navbar offset) except monster search (uses `block:'center'` and currently doesn't scroll on cold load).
- **Rules general**: `.rules-search-input` (autoFocused), `.match-count-display` ("X / N"), `.rules-navigation button` (first=▲, last=▼), `.rules-flow-container [id]`, marks via `mark.search-highlight`.
- **Command palette**: `.command-palette-overlay`, `.command-palette-input`, `.command-palette-item` (`.active` = keyboard-selected), `.command-palette-empty` ("No matches"). Opens with Ctrl/Cmd+K or nav Search; Escape closes.
- **Overlays**: `.cover-overlay` (location map + monster image fullscreen; click overlay to close). BackToTop: `.back-to-top` (present only when scrollY > 400 — query fresh each time).
- **Playwright refs** (`e123`, `f3e45`) go stale after re-renders/navigation — prefer the CSS/id selectors above or re-snapshot.

## Data quirks (verify against JSON before filing)

- `monsters.json`: Gas Spore has lowercase `"size": "large"` (1 of 636); 10 monsters have compound `"Medium or Small"` (Aberrant Cultist, Archmage, Assassin, Bandit*, Berserker*…); "Kobold Warrior" is typed `Dragon` (suspicious but possibly intentional custom content — ask upstream before filing).
- `2024/spells.json`: 164 spells carry BOTH `concentration: true` AND a duration starting with "Concentration, " (5e files never do) — renders duplicated in UI (bug file).
- `magic-items.json`: all 415 items have `requiresAttunement` boolean (194 true); no `attunement` field. Adamantine Armor's `subtype` is the prose "medium or heavy, but not hide" (legit data, verbose card suffix).
- `conditions.json`: 16 entries — 14 untagged (show in both versions) + two `Exhaustion` entries tagged `5e`/`2024` with different content.
- Spell/monster/equipment name inputs carry `pattern="[A-Za-z ]+"` + `maxlength="50"`; pattern does NOT restrict typing (React filters live) but makes the input invalid for apostrophe values (Enter → blocked implicit submission, `validationMessage` confirmed).
- Monster/Lore/thumbnail images: `public/images/<monster-index>.jpg` derived by convention (`getMonsterImageUrl`); 7 monsters lack the file (bug file). Location maps: explicit `image` field in `locations.json` (7 of 10).

## Pitfalls (hit these yourself — don't re-learn them the hard way)

- **Reset persisted filters before deep-link probes.** Every lane persists filters to localStorage; a leftover filter can hide the `?index=` target and masquerade as a broken deep link. This produced THREE false leads this run (monsters CR-max, equipment Property=Finesse, spells name filter). Either `localStorage.removeItem('<lane>Filter')` + reload first, or check the target's presence under the current filter before concluding.
- **`browser_run_code_unsafe` runs in the Playwright server context**: bare `document`/`window` are undefined there — everything DOM-side must be inside `page.evaluate(() => ...)`.
- **Tool results come back as `"### Result\n<json-string>"` strings** — slice/parse accordingly; spreading them into objects yields character arrays.
- **Detached-node artifacts**: after React unmounts an element (e.g. BackToTop at scrollY≤400), a previously captured element reference still answers `getComputedStyle` with stale values — re-query by selector after every state change.
- **Playwright auto-scrolls before clicking** — `scrollY` measured after a `.click()` on an off-screen element reflects the TOOL's scroll, not the app's. Measure scroll effects only after app-driven navigation/expansion, or use `dispatchEvent`/JS clicks when scroll fidelity matters.
- **Smooth scrolling is async** — wait ≥900–1200ms after a scroll trigger before reading `scrollY`; mid-flight values look like "it's moving toward a different target".
- **Id counts ≠ item counts**: list lanes render wrapper + inner card (sometimes + bookmark control) sharing/adjacent ids — magic items show 3 ids per item (`x`, `x`, `bookmarked-x`). Divide before comparing to data counts (this nearly filed a phantom "attunement filter broken" bug: 582 ids = 194 items × 3, exactly matching the data).
- **Version state is in-memory**: after restoring `ruleVersion` in localStorage via evaluate, the running app keeps its old version until a full reload.
- **`ruleVersion` set to a garbage string** makes `useVersionedData` THROW (ErrorBoundary page). Recovery requires clicking a valid version FIRST, then "Try again" — order matters; a bare "Try again" rethrows.
- **Playwright MCP `waitFor*`/waits**: keep in-page waits ≤5s per call; `browser_wait_for({time})` caps at 30s but stay ≤3s for data loads observed this run (spells ~1.5s, monsters ~2s, magic items ~2.5s cold).
- **The app is served under `/dnd-tools/` in dev too** — a 404 from `http://localhost:5173/` means wrong path, not a dead server.
- **Deployed GitHub Pages can lag `main`** — reproduce locally before filing anything that only appears in production.