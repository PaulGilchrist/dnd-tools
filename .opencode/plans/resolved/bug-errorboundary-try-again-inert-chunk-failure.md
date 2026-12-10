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

Clicking "Try again" after the network is restored produces no observable change: the ErrorBoundary re-renders its children, the lazy component's cached rejected payload re-throws immediately, and the boundary displays again. The user is stuck on the error page until they manually reload. Console shows the import errors (5 errors observed during the blocked navigation); the Vite server log confirmed the exact caught error: `TypeError: Failed to fetch dynamically imported module: http://localhost:5173/dnd-tools/src/components/spells/Spells.jsx`, caught at `ErrorBoundaryCatcher` (`src/components/common/ErrorBoundary.jsx:15`).

## Likely location

Confident on the mechanism, guessing on the exact fix shape:

- `src/App.jsx` lines 15–31: the `React.lazy(() => import(...))` objects are module-level constants; React caches the rejected payload inside the lazy object, so re-rendering never re-calls the importer.
- `src/components/common/ErrorBoundary.jsx`: the retry handler resets boundary state (a plain `setState` re-render), which is sufficient for synchronous render crashes but structurally cannot revive a rejected lazy payload.

## Suggested fix

In `ErrorBoundary`'s retry handler, distinguish import/chunk failures from render crashes and `window.location.reload()` for the former. Detection options (pick after reading the boundary's current state shape): match the error message (`/Failed to fetch dynamically imported module|error loading dynamically imported module|Loading chunk/i` — message text varies by browser), or tag the failure at the source by wrapping each lazy import: `React.lazy(() => import('./X').catch(err => { throw new ChunkLoadError(err); }))` with a small marker class/flag the boundary checks. A reload is acceptable UX here because the app has no in-page transient state worth preserving on this path (filters persist in localStorage).

Test hook: unit-test the retry handler with a mocked error carrying the import-failure message → assert `location.reload` called; with a plain `Error('boom')` → assert state-reset-only behavior (no reload).

## Severity

Minor UX issue / broken retry affordance — the "Try again" control is inert (zero delta) for this failure class, which the instructions classify as a bug rather than a UX note. Bounded impact: it only triggers on chunk-load failure (flaky network or a deploy race where an old tab loads a stale chunk hash), recovery is one manual reload away, and no data is at risk.

## Resolution

**FIXED — 2026-12-10.** The likely-location guess was confirmed exactly: all 17 route components in `src/App.jsx` (lines 15–31) are module-level `React.lazy(() => import(...))` constants and React caches the rejected payload inside the lazy object, so the boundary's `setState({ error: null })` retry re-threw the same cached rejection. Pre-fix live re-verification matched the filed evidence: chunk blocked → boundary renders; unroute + "Try again" → `retryState: {boundary: true, cards: 0, loading: false}` (zero delta, console errors 3→5 from the rethrow); manual reload → lane renders (394 cards — this profile runs rule version 2024, not 5e/341).

Implemented the reload-based option of the suggested fix (task-sanctioned: filters persist in localStorage, so nothing transient is lost on this path):

- `src/components/common/ErrorBoundary.jsx` — added a module-level `CHUNK_LOAD_FAILURE_PATTERN` + `isChunkLoadFailure(error)` helper matching the browser-specific import-failure wordings (Chromium "Failed to fetch dynamically imported module", Firefox "error loading dynamically imported module", the "Loading chunk" family). New `ErrorBoundaryCatcher.handleRetry()`: chunk-load failure → `window.location.reload()`; everything else → the existing state-reset retry. The version-garbage error (`Entity "spells" does not support rule version "..."`) does not match the pattern, so the keyed-catcher auto-recovery and bare-retry-rethrow contracts are unchanged.
- `src/App.jsx` untouched — the tag-at-source alternative would touch all 17 lazy declarations, while boundary-side detection is the single choke point covering every route. ErrorBoundary is shared (no 5e/2024 sibling needs the same fix).

Regression tests (added to the existing `src/components/common/ErrorBoundary.test.jsx`, per the filed test hook):

- `it.each` over all three browser wordings: child throws `TypeError` with the import-failure message → "Try again" calls `window.location.reload()` exactly once (spy via `vi.stubGlobal('location', { ...window.location, reload })` — jsdom 31 makes `window.location`/`location.reload` non-configurable, but vitest's jsdom environment exposes a configurable `globalThis.location`, so stubGlobal works) and keeps the error state (no state reset — the reload is the retry).
- The existing genuine-render-crash test gained the discriminating negative: `reload` NOT called, in-page recovery still works.

Verification:

- `npx vitest run src/components/common/ErrorBoundary.test.jsx` → 8/8 passed; touched folder `src/components/common/` → 37 files / 562 tests passed; full suite → 2133 passed; `npm run lint` → zero errors/warnings.
- Live re-verification (Playwright, fresh loads): block `**/src/components/spells/Spells.jsx*` → navigate `/spells` → boundary renders (catch behavior unchanged, no hang); unroute → click "Try again" → the page reloads itself and the lane renders — `{boundary: false, cards: 394, loading: false}` with NO manual reload.
- Sanity: version-garbage path intact — `ruleVersion=banana` → version-specific copy + bare "Try again" rethrows without reloading; nav version click auto-recovers (341 cards under 5e). localStorage snapshot restored exactly; `public/data/` untouched.