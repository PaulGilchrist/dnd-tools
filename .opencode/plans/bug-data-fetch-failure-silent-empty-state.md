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