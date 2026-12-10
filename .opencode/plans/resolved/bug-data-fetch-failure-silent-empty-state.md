# bug: data-fetch failure renders as a silent or MISLEADING empty state (no error feedback anywhere)

**Filed:** 2026-12-10 (QA run 5) — confirmed live against local dev server (current `main`, HEAD `56cdeac`).

## Summary

When a `public/data/*.json` fetch fails (network abort, 404, corrupt JSON), no lane shows any error: `useDataCache` swallows the failure, leaves its `error` state permanently `null`, and lanes render their *empty-filter-result* UI instead. On `/spells` the user is actively misinformed ("No spells match your filters… Reset filters") when the real problem is that the data never loaded — and "Reset filters" cannot fix it. On `/monsters/search` and `/magic-items` the failure is a silent empty list with no message at all.

## Steps to reproduce

1. Start the dev server (`npm run dev`), open `http://localhost:5173/dnd-tools/spells`.
2. In the Playwright/DevTools context, block data requests: `page.route('**/dnd-tools/data/**', route => route.abort())` (equivalently: DevTools → Network → offline, or a 404-ing data file).
3. Navigate (hard reload) to `http://localhost:5173/dnd-tools/spells`.
4. Observe the rendered lane.
5. Repeat steps 2–3 for `http://localhost:5173/dnd-tools/monsters/search` and `http://localhost:5173/dnd-tools/magic-items`.
6. Control: `page.unroute(...)` + reload — all lanes render normally (341 spell cards etc.), confirming the trigger is the fetch failure, not app state.

## Expected behavior

A data-load failure is distinct from "your filters exclude everything". The lane should show an error state (e.g. "Could not load data — check your connection" with a Retry/reload action), not the filter-empty state. The `useDataCache` hook already declares an `error` field in its return shape — it should carry the failure.

## Actual behavior

- `/spells` with data blocked: renders the filter form plus **"No spells match your filters — Try broadening your search or resetting the filters." + a "Reset filters" button** (verified: `resetBtn: true`, 0 cards). Clicking "Reset filters" clears filters but the message persists — the data is still missing. Console gets one `console.error` (from `handleError`) but nothing visible in the UI.
- `/monsters/search` with data blocked: filter form + **silent empty list** — no message, no reset affordance, 0 cards.
- `/magic-items` with data blocked: same silent empty list, 0 cards.
- No ErrorBoundary is triggered (the failure is caught, not thrown into React). `loading` flips to `false` on failure, so not even a lingering "Loading..." is shown.
- After unblocking + reload: full recovery (341 cards) — the failure is transient-state-dependent but the UI never tells the user that.

## Likely location

Confident: `src/data/dataServiceHooks.js` — `useDataCache`:

- Line 10: `const [error] = useState(null);` — the error state has **no setter and is never assigned**; it is returned as `null` forever.
- Lines 31–35: the `catch` swallows the fetch error and only does `setLoading(false)`, leaving `data: null`.
- Every lane then receives `{ data: null, loading: false, error: null }` and falls into its empty-result branch: `Spells.jsx` renders its "No spells match your filters" empty state (same branch as a genuine zero-match filter — the two are indistinguishable), while the monster/magic-items/equipment lanes render an empty list with no empty-state component at all (see the separate empty-state-parity improvement note in `docs/app-exploration.md`).

## Suggested fix

1. In `useDataCache`, add the missing setter and capture the error: `const [error, setError] = useState(null);` and in the `catch`, `setError(err)` alongside `setLoading(false)`.
2. In each lane (or a shared wrapper), when `error && !loading`, render a distinct error StateMessage (the repo already has `StateMessage` with a `children` slot used by ErrorBoundary/NotFound) with a retry action (`window.location.reload()` or re-triggering the fetch by clearing the data-cache entry for the key).
3. Keep the filter-empty state for `data` loaded + zero matches only.
4. Tests: `useDataCache` with a rejected `fetchAndCache` → `{ data: null, loading: false, error: <Error> }`; a lane-level test that the error StateMessage renders and the empty-filter message does not.

## Severity

Broken feature (error handling) — the app silently misreports a load failure as an empty result set, and on the flagship spells lane it points the user at a control ("Reset filters") that cannot help. No data-integrity risk (nothing is written), but it destroys user trust during any network/deploy hiccup and makes real outages look like user error.

## Resolution

**FIX: FIXED — `useDataCache` now carries the failure and the three repro lanes render a distinct error state with a retry.** The bug file's "Likely location" was exact (line-for-line); the "Suggested fix" was followed with one refinement: the retry action re-runs the hook's fetch effect (attempt counter) instead of `window.location.reload()`, because `fetchAndCache` never caches a rejected result (its in-flight entry is cleared in `finally`), so an in-place retry genuinely refetches — verified live (recovery without a reload).

### What was actually wrong
- Confirmed live (2026-12-10, dev server, data blocked via `page.route('**/dnd-tools/data/**', abort)`): `/spells` rendered "No spells match your filters" + a "Reset filters" button that cannot help (0 cards); `/monsters/search` and `/magic-items` rendered silent empty lists; control unroute+reload restored 341 spell cards.
- Root cause exactly as guessed: `src/data/dataServiceHooks.js` declared `const [error] = useState(null)` (no setter, never assigned) and the effect's `catch` only called `setLoading(false)`. Every consumer received `{ data: null, loading: false, error: null }` and fell into its empty-result branch.
- Not a data problem: `public/data/` untouched and clean (`git status --porcelain public/data/` empty).

### Files changed
- `src/data/dataServiceHooks.js` — `useDataCache`: added the missing `setError`; the `catch` now stores the error (`setError(err)`) and the success path clears it (`setError(null)`); new `retry` field in the return shape (clears error, re-enters loading, bumps an `attempt` counter that re-runs the fetch effect — a comment documents why the counter is unread in the effect body). Return shape is now `{ data, loading, error, retry }` on both the cached and fetch paths. The hook fix benefits every lane: `error` now carries the failure app-wide.
- `src/components/spells/Spells.jsx` — distinct error branch after the loading check: `StateMessage type="error"` ("Could not load spells" / "Check your connection and try again.") + "Try again" button wired to the hook's `retry`. The filter-empty state now only renders for loaded data with zero matches. (Function is at exactly the 200-line `max-lines-per-function` cap.)
- `src/components/monsters/MonsterSearch.jsx` — same pattern ("Could not load monsters"), replacing the silent empty list.
- `src/components/magic-items/MagicItems.jsx` — same pattern ("Could not load magic items"), replacing the silent empty list.
- New regression tests (repo convention: focused disambiguated files, mirroring each sibling's mock setup):
  - `src/data/dataServiceHooks.test.js` — rejected `fetchAndCache` → `{ data: null, loading: false, error: <Error> }`; `retry()` refetches and recovers (2 calls, same key/url); success keeps `error` null.
  - `src/components/spells/Spells.dataError.test.jsx` — error StateMessage renders (role=alert); the "No spells match your filters" message and "Reset filters" button do NOT render; "Try again" calls the hook's retry.
  - `src/components/monsters/MonsterSearch.dataError.test.jsx` — error state renders; no silent empty list/form; retry wired.
  - `src/components/magic-items/MagicItems.dataError.test.jsx` — error state renders; no silent empty list/form; retry wired.

### Scope note
The bug file's repro/expected behavior covers `/spells`, `/monsters/search`, and `/magic-items` — those three are wired. The other data lanes (equipment, rules, locations, 2024 rules lanes, monster lore) still render their pre-existing empty UI on fetch failure, but they now receive a populated `error` from the shared hook, so wiring them is the same ~10-line pattern per lane — natural follow-up alongside the existing "Empty-state parity across lanes" backlog item (`docs/app-exploration.md`).

### Verification
- `npx vitest run` (4 new files) → 12 passed. Touched folders (`src/data/`, `src/components/spells/`, `src/components/monsters/`, `src/components/magic-items/`) → 15 files, 167 passed. Full suite → 2130 passed. `npm run lint` → 0 errors, 0 warnings.
- Live re-verification (Playwright, original repro steps re-run, data blocked):
  - `/spells`: distinct error state ("Could not load spells", role=alert) + "Try again"; NO "No spells match your filters", NO "Reset filters" ✓ (the exact Expected).
  - "Try again" while still blocked → error state returns (proves the retry genuinely refetches live) ✓; unroute + click "Try again" → 341 cards WITHOUT a reload ✓; reload → 341 ✓.
  - `/monsters/search`: "Could not load monsters" error state (no more silent empty list) ✓; unblocked normal load → 630 cards (default XP cap, per playbook) ✓.
  - `/magic-items`: "Could not load magic items" error state ✓; unblocked + retry → 415 cards ✓.
  - Adjacent sanity: `/equipment-items` → 289 cards ✓; `/spells` version toggle 5e→2024 → 394 cards ✓ (the hook's key-change path).
  - Console: only the two expected browser-level `net::ERR_FAILED` resource errors for the blocked fetches; no new app errors.
- `git status --porcelain public/data/` → clean. localStorage: `ruleVersion` toggled 2024→5e for the repro and restored to its original `"2024"` via the nav toggle; the `monsterFilter` key created by the `/monsters/search` visit was removed — key set matches the pre-probe snapshot exactly.