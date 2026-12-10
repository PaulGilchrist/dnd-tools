# bug: ErrorBoundary "Try again" is inert after a lazy-chunk load failure — only a manual reload recovers

**Filed:** 2026-12-10 (QA run 5) — confirmed live against local dev server (current `main`, HEAD `56cdeac`).

## Summary

When a `React.lazy` route component's chunk fails to load (flaky network, deploy-time 404), the ErrorBoundary correctly catches it — but the "Try again" button cannot recover: React.lazy caches the rejected import at module level, so the boundary's state-reset retry re-throws the same cached rejection with zero observable delta. Only a full manual page reload recovers.

## Steps to reproduce

1. Dev server running; open `http://localhost:5173/dnd-tools/spells` once (normal load).
2. Block the lazy chunk request: `page.route('**/src/components/spells/Spells.jsx*', route => route.abort())` (in dev, Vite serves the lazy module at this URL; in production the equivalent is the hashed chunk JS file 404-ing).
3. Navigate to `http://localhost:5173/dnd-tools/spells` → ErrorBoundary renders: "Something went wrong / An unexpected error occurred while displaying this page. Please try again. / [Try again]" (verified: `boundary: true`, no infinite "Loading..." — the Suspense fallback does NOT hang).
4. `page.unroute(...)` (network restored).
5. Click **"Try again"**.
6. Observe: boundary still displayed, 0 cards, no re-fetch of the chunk (verified: `retryState: {cards: 0, boundary: true, loading: false}` — zero delta).
7. Control: full `page.reload()` → lane renders normally (341 cards) — proving the network is fine and the retry path, not the network, is the dead end.

## Expected behavior

"Try again" should re-attempt the failed dynamic import (or, failing that, tell the user a reload is needed). The playbook's standing claim — "'Try again' remains the retry path for genuine (non-version) render crashes" — does not hold for import failures.

## Actual behavior

Clicking "Try again" after the network is restored produces no observable change: the ErrorBoundary re-renders its children, the lazy component's cached rejected payload re-throws immediately, and the boundary displays again. The user is stuck on the error page until they manually reload. Console shows the import errors (5 errors observed during the blocked navigation).

## Likely location

Confident on the mechanism, guessing on the exact fix shape:

- `src/App.jsx` lines 15–31: the `React.lazy(() => import(...))` objects are module-level constants; React caches the rejected payload inside the lazy object, so re-rendering never re-calls the importer.
- `src/components/common/ErrorBoundary.jsx`: the retry handler resets boundary state (a plain `setState` re-render), which is sufficient for synchronous render crashes but structurally cannot revive a rejected lazy payload.

## Suggested fix

In `ErrorBoundary`'s retry handler, distinguish import/chunk failures from render crashes and `window.location.reload()` for the former. Detection options (pick after reading the boundary's current state shape): match the error message (`/Failed to fetch dynamically imported module|error loading dynamically imported module|Loading chunk/i` — message text varies by browser), or tag the failure at the source by wrapping each lazy import: `React.lazy(() => import('./X').catch(err => { throw new ChunkLoadError(err); }))` with a small marker class/flag the boundary checks. A reload is acceptable UX here because the app has no in-page transient state worth preserving on this path (filters persist in localStorage).

Test hook: unit-test the retry handler with a mocked error carrying the import-failure message → assert `location.reload` called; with a plain `Error('boom')` → assert state-reset-only behavior (no reload).

## Severity

Minor UX issue / broken retry affordance — the "Try again" control is inert (zero delta) for this failure class, which the instructions classify as a bug rather than a UX note. Bounded impact: it only triggers on chunk-load failure (flaky network or a deploy race where an old tab loads a stale chunk hash), recovery is one manual reload away, and no data is at risk.