# bug-data-fetch-error-state-remaining-lanes

### Summary
The data-fetch error-state parity shipped in `51b5022` (fighting styles, wild magic surge, conditions, ability scores, locations) left **8 lanes unwired**: on a failed data fetch, **weapon-mastery CRASHES to the full-page ErrorBoundary** (unguarded `.map` on null data), maneuvers and rules-general render a misleading "No X found." empty state, and backgrounds / races / classes / monster-lore / feats render silently empty — none shows a lane-level error message or a retry affordance.

### Steps to reproduce
1. Open a fresh browser context (empty localStorage) and block all data fetches: `page.route('**/dnd-tools/data/**', r => r.abort())`.
2. Navigate to `http://localhost:5173/dnd-tools/2024/rules/weapon-mastery` → the whole page is replaced by the ErrorBoundary ("Something went wrong / An unexpected error occurred while displaying this page. Please try again.").
3. Navigate to each of the others and observe the lane body:
   - `http://localhost:5173/dnd-tools/2024/rules/maneuvers`
   - `http://localhost:5173/dnd-tools/rules/general`
   - `http://localhost:5173/dnd-tools/2024/rules/backgrounds`
   - `http://localhost:5173/dnd-tools/rules/races`
   - `http://localhost:5173/dnd-tools/rules/classes`
   - `http://localhost:5173/dnd-tools/monsters/lore`
   - `http://localhost:5173/dnd-tools/rules/feats`
4. CONTROL (wired lane, same abort): `http://localhost:5173/dnd-tools/rules/fighting-styles` → correct `state-error` StateMessage "Could not load fighting styles / Check your connection and try again." + working "Try again" (in-place recovery after `page.unroute(...)` verified for all five `51b5022` lanes, including locations which previously crashed).

### Expected behavior
Every data-bearing lane degrades gracefully on a failed fetch, per the pattern established by the original `bug-data-fetch-failure-silent-empty-state` fix and `51b5022`: a lane-level `StateMessage type="error"` ("Could not load <X> — check your connection and try again") + a "Try again" button that recovers in place (the `useDataCache` retry counter re-fetches; rejections are never cached). At minimum, no full-page crash on a recoverable network condition, and no message that blames data emptiness for a network failure.

### Actual behavior
Per-lane results (all live-verified 2026-12-11 with all `data/**` fetches aborted):

| Lane | Fetch-failure behavior |
|---|---|
| weapon-mastery | **ErrorBoundary crash.** Console: `TypeError: Cannot read properties of null (reading 'map') at WeaponMastery2024` (unguarded `weaponsData.map` in render; the dev stack frame reads the Vite-transformed line :54, source line 21). ErrorBoundary "Try again" recovers once the network is back (verified: 8 items render after unroute + click), but re-crashes while it is still down and never explains the failure at lane level. |
| maneuvers | Misleading empty state: "No maneuvers found." — the `!Array.isArray(maneuvers) \|\| maneuvers.length === 0` guard (Maneuvers2024.jsx:58-60) conflates a failed fetch with genuinely empty data. |
| rules-general | Misleading empty state: "No rules found." (RulesSearch.jsx:158 — same conflation). |
| backgrounds | Silent empty: page header + (under 5e) the Only2024 notice, zero cards, no feedback — `backgroundsData && backgroundsData.map(...)` (Backgrounds2024.jsx:78) short-circuits on null. |
| races | Silent empty: header + page description, zero cards, no feedback (`racesData?.map`, Races.jsx:117). |
| classes | Silent empty: header + page description, zero cards, no feedback (`playerClassesData?.map`, PlayerClasses.jsx:58). |
| monster-lore | Silent empty: "Monster Lore" heading only, no feedback. |
| feats | Silent empty: header + page description, zero cards, no feedback, no crash — the lane ignores the hook's `error` (its empty-state gating fix prevented false filter-blame but left no fetch-failure surface). |

### Likely location
App-side (not data). All eight lanes fetch through `useDataCache` (src/data/dataServiceHooks.js), which already returns `{ data: null, loading: false, error, retry }` on failure — the lanes simply never destructure/consume `error`/`retry`. The fix pattern exists verbatim in the `51b5022` diff (five sibling lanes) and in the playbook's "Data-fetch error-state lane recipe". Files: `src/components/2024/WeaponMastery2024.jsx` (crash), `src/components/2024/rules/maneuvers/Maneuvers2024.jsx`, `src/components/rules/RulesSearch.jsx`, `src/components/2024/rules/Backgrounds2024.jsx`, `src/components/rules/Races.jsx`, `src/components/rules/player-classes/PlayerClasses.jsx`, `src/components/monsters/MonsterLore.jsx`, `src/components/rules/Feats.jsx`. (Confident — source read for every lane plus live confirmation of all eight.)

### Suggested fix
Apply the `51b5022` pattern per lane: destructure `error`/`retry` from the data hook and early-return `StateMessage type="error"` + "Try again" immediately after the loading branch (hides lane chrome, consistent with loading). Two lane-specific notes:
- **maneuvers / rules-general**: the error check must run BEFORE (or split) the existing empty-data guard, so a failed fetch shows the error state while a genuinely empty dataset keeps "No X found."
- **weapon-mastery** is the priority instance (crash class, same as locations pre-`51b5022`).
Test convention: co-located `<Lane>.dataError.test.jsx` files mocking the data hook through a mutable-state object the `vi.mock` factory closes over (see `FightingStyles.dataError.test.jsx` / `Locations.dataError.test.jsx` from `51b5022`). When wiring, also correct the playbook's "remaining unwired data lanes" bullet in place — this re-survey proved rules search and maneuvers DO carry blame-absence surfaces ("No X found.") that fire on failure, and feats' error path is unwired despite its empty-state gating fix.

### Severity
**Broken feature.** weapon-mastery takes down the entire page on a transient/recoverable network failure — the crash class the project explicitly fixed for locations in `51b5022` hours earlier. The other seven lanes are the original misleading-empty/silent-empty bug class (a failed fetch is indistinguishable from "no data", with no retry path short of a manual reload). 9 of 17 data lanes are wired (the four filter lanes + the five `51b5022` lanes); the same condition produces three different behaviors depending on the lane.

## Resolution

**FIXED 2026-12-11.** All 8 lanes wired with the `51b5022` pattern (destructure `error`/`retry` from the data hook; early-return `StateMessage type="error"` + "Try again" immediately after the loading branch). Reproduced live first (isolated-context tab, `page.route('**/dnd-tools/data/**', r => r.abort())`): weapon-mastery ErrorBoundary crash with console `TypeError: Cannot read properties of null (reading 'map') at WeaponMastery2024`, maneuvers/rules-general "No X found.", backgrounds/races/classes/monster-lore/feats silent-empty, fighting-styles control correct — exactly as filed.

**Root cause vs. the filed guess:** confirmed for 7 of 8 lanes. One correction: the rules-general fix does NOT live in `RulesSearch.jsx` — that component receives `rules` via props and never sees the hook. The fix is in its parent `Rules.jsx` (`GeneralRules`, the `useRules()` consumer): the error early return sits ABOVE RulesSearch's mount, so RulesSearch's "No rules found." guard is kept for genuinely empty data (same split as maneuvers).

**Lane-specific implementations:**
- `src/components/2024/WeaponMastery2024.jsx` (priority crash): error early return replaces the unguarded `weaponsData.map` render; ErrorBoundary no longer reached.
- `src/components/2024/rules/maneuvers/Maneuvers2024.jsx`: error check placed BEFORE the `!Array.isArray(maneuvers) || length === 0` guard — failed fetch → error state; genuinely empty data keeps "No maneuvers found." (both sides locked in tests).
- `src/components/rules/Rules.jsx`: error early return before RulesSearch mounts (see correction above).
- `src/components/2024/rules/Backgrounds2024.jsx`, `src/components/rules/Races.jsx`, `src/components/rules/player-classes/PlayerClasses.jsx`, `src/components/rules/Feats.jsx`: single-hook error/retry early returns (Races/PlayerClasses/Feats via `useVersionedData`, which returns `useDataCache`'s `error`/`retry`).
- `src/components/monsters/MonsterLore.jsx`: THREE hooks — `error` = any of `monstersError || monsterTypesError || subtypesError` (the grouped render needs all three), "Try again" re-runs all three retries (healthy ones resolve from the in-memory cache). New pattern detail recorded in the playbook recipe bullet.
- `src/components/rules/Feats.jsx` sits at exactly the 200/200 `max-lines-per-function` cap after wiring — the stale EmptyFilterState-gating comment was compressed one line to fit (its rationale updated: the error early return now precedes the gate).

**Dual-ruleset check:** weapon-mastery/maneuvers/backgrounds are 2024-only (no 5e siblings); races/classes/feats are single components serving both versions via `useVersionedData` (one fix covers both); monster-lore/rules-general are version-agnostic. No sibling module needed the same fix.

**Regression tests (8 new, `<Lane>.dataError.test.jsx` convention from `51b5022`):** `WeaponMastery2024.dataError.test.jsx`, `Maneuvers2024.dataError.test.jsx`, `Rules.dataError.test.jsx`, `Backgrounds2024.dataError.test.jsx`, `Races.dataError.test.jsx`, `PlayerClasses.dataError.test.jsx`, `MonsterLore.dataError.test.jsx`, `Feats.dataError.test.jsx` — 42 tests total, each locking: error state copy, no crash / no lane chrome / no blame-absence message on failure, "Try again" → retry, no error state during loading, `no-print` class.

**Verification:**
- Live re-run of the repro under the same route-abort: all 8 lanes render `state-error` ("Could not load weapon masteries" / "maneuvers" / "rules" / "backgrounds" / "races" / "player classes" / "monster lore" / "feats" + "Check your connection and try again.") with a "Try again" button; zero ErrorBoundary, zero "No X found." on failure.
- In-place recovery (playbook trick — `page.unroute(...)` + click "Try again", NO reload): weapon-mastery → 8 items (Cleave first); monster-lore → all 14 type groups; feats → 42 cards.
- Tests: 8 new files pass (42 tests); touched folders 85 files / 802 tests pass; FULL suite 183 files / 2428 tests pass; `npm run lint` zero errors / zero warnings.
- `git status --porcelain public/data/` clean; probe localStorage keys (`spellFilter`, `theme` in the isolated partition) deleted exactly, partition verified empty.

**Playbook:** "Data-fetch error-state lane recipe" bullet corrected in place — class CLOSED, all 17 data lanes wired, rules search / maneuvers / feats recorded as DOING carry blame-absence surfaces, multi-hook MonsterLore pattern + Feats cap note added; the run-5 network-failure bullet's stale "remaining lanes still render their empty-filter/silent UI" expectation marked obsolete.