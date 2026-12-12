# bug-dice-roller-load-error-no-dismiss

### Summary
When a die's 3D asset fails to load (GLB model or `dice-faces.json`), the `DiceStage` overlay renders a centered "Failed to fetch" error message but provides **no way to dismiss it**: there is no close button, the Escape key has no handler, and the projected dismiss hit-box (`.dice-hit`) is left at 0×0 px in the top-left corner (unpositioned, because there is no die to track). The only escape is to roll another die, which re-attempts the load — so if the asset is permanently broken the error overlay persists indefinitely.

### Steps to reproduce
1. Start the dev server and open `http://localhost:5173/dnd-tools/spells` in a fresh tab (the dice tray is always visible bottom-left).
2. Make a die model fail to load. E.g. with Playwright: `await page.reload()` (clears the in-memory model/mapping caches), then `await page.route('**/models/dice/d8.glb', r => r.abort())` BEFORE the first d8 roll (a cache-fresh tab; an abort installed after a successful load proves nothing — the model is cached).
3. Click the tray button `Roll a d8` (`.dice-roll-btn[aria-label="Roll a d8"]`).
4. Observe the overlay: a centered `.dice-stage-message` reading "Failed to fetch" appears; the result badge stays hidden.
5. Try to dismiss it:
   - Press `Escape` → nothing happens (overlay + message remain).
   - Click the die's hit-box (`.dice-hit`) → the click fails / has no effect (the element is 0×0 px at left:0, top:0).
   - Click anywhere else → passes through to page content (the overlay is `pointer-events:none`), the error stays.
6. The only thing that clears the error is clicking ANY die-type button again (which runs `setResult(null); setError(null)` and re-rolls). With the route still aborting, re-rolling d8 fails again and the error re-appears.

### Expected behavior
The error state should be dismissable like the rolled-die state is: a close/dismiss affordance (button, or Escape-to-close, or a positioned hit-box) so the user can clear the failed-roll overlay and return to reading without having to roll another die.

### Actual behavior
- The error message renders (`.dice-stage-message`, text "Failed to fetch", `pointer-events:none`).
- `Escape` is a no-op (no `useEscapeClose` / key handler in `DiceStage`).
- The dismiss hit-box `.dice-hit` exists in the DOM but measures `0×0` at `(0,0)` — `getBoundingClientRect()` returns `{width:0, height:0, left:0, top:0}` and a real `.click()` on it fails. It is never positioned because `diceScene.js:_placeOverlay()` early-returns when `this.die` is null (the model load threw before `this.die` was assigned), so the hit-box keeps its unstyled default geometry.
- The error message itself is not interactive (`pointer-events:none`), so clicking it does nothing.
- Console shows exactly one expected error for the aborted fetch (`Failed to load resource: net::ERR_FAILED`); no other errors.
- Only re-rolling a die clears the error (verified: after `page.unroute(...)` + clicking d8 again, the error unmounts and the die settles with a result badge).

### Likely location
`src/components/dice-roller/DiceStage.jsx` — the error branch (line ~63) renders `<div className="dice-stage-message">{error}</div>` with no dismiss control, and the component has no Escape/close handler. Contributing: `src/components/dice-roller/diceScene.js:_placeOverlay()` (line ~174) only positions `.dice-hit` when `this.die` is set, so in the error state the hit-box is left at its 0×0 default. Confident about the location (read the source; reproduced live).

### Suggested fix
Give the error state a dismiss affordance. Simplest: in `DiceStage.jsx`, render a dismiss button inside (or next to) `.dice-stage-message` that calls `onDismiss` (the same handler the hit-box uses), and/or wire `useEscapeClose` (already used by the cover overlays) so Escape clears the stage. Alternatively, when `error` is set, position/size `.dice-hit` over the message (or add a dedicated close button) so the existing dismiss path works. Whichever approach, the error overlay must be clearable without re-rolling a die. A unit test should assert the error state renders a dismiss control and that invoking it unmounts the stage.

### Severity
minor UX issue — the primary roll/dismiss feature works; this is the defensive asset-failure path (requires a GLB/JSON load failure, e.g. a network blip, 404, or corrupted asset). Feedback IS shown, and an escape exists (re-roll), but the dedicated dismiss affordance is absent and the hit-box is inert (0×0), so a user who hits a persistently-broken asset is left with a permanent centered error overlay and no clean way to close it. Not a data-integrity risk; no broken happy-path feature.

## Resolution

**FIXED — 2026-12-12.** Root cause confirmed exactly as the black-box guess; no `public/data/` involvement (repo-owned `public/models/dice/` assets, not synced data).

### What was actually wrong
- `DiceStage.jsx` rendered the error branch as `<div className="dice-stage-message">{error}</div>` with **no dismiss control**, and the component had **no Escape/close handler**. Confirmed live: Escape was a no-op and a real `.click()` on `.dice-hit` timed out.
- Contributing factor confirmed: `diceScene.js:_placeOverlay()` early-returns when `this.die` is null (the GLB load threw before `this.die` was assigned), so `.dice-hit` stays at its unstyled 0×0 default at `(0,0)` — inert (a zero-area element cannot intercept pointer events, so it is harmless to the user, just non-functional as a dismiss target).

### Fix
Added a dedicated dismiss affordance to the error state instead of repositioning the inert hit-box (kept `diceScene.js` untouched — the 0×0 hit-box cannot block anything and the happy-path placement is unchanged):
- `src/components/dice-roller/DiceStage.jsx` — wired `useEscapeClose(Boolean(error), onDismiss)` (the established keyboard-close hook used by the `.cover-overlay` consumers) and rendered a dismiss button inside `.dice-stage-message` (`.dice-stage-message-close`, `fa-xmark` icon, `aria-label="Dismiss"`, `onClick={onDismiss}`). Escape is **scoped to the error state** — a successfully rolled die is still dismissed by clicking its hit-box, so the rolled-die contract is unchanged.
- `src/components/dice-roller/DiceRoller.css` — `.dice-stage-message` is now a flex chip; added `.dice-stage-message-close` with the `pointer-events: auto` opt-in over the `pointer-events:none` stage (mirrors `.dice-hit`), plus hover/focus-visible states from existing theme tokens (no `!important`, no inline styles).
- `src/components/dice-roller/DiceStage.test.jsx` (new) — regression lock: the error state renders a dismiss control, invoking it calls `onDismiss`, Escape dismisses while the error shows, and Escape stays inert while no error is showing (scoping). `./diceScene` is mocked (WebGL) via the mutable-state `vi.mock` convention, driving the `onError` callback directly.

### Verification
- **Live repro re-run** (Playwright, isolated `qa-dice-dismiss` context; `d8.glb` aborted before the first roll): the error chip renders "Failed to fetch" with a 20×20 `pointer-events:auto` dismiss button → a real click **dismissed the message + stage and de-pressed the tray button**; **Escape** also dismissed both; a healthy **d20** roll still settles ("d20: 6") with the hit-box positioned 169×169px and dismisses via `.dice-hit`; **Escape is inert on a healthy die** (stage + badge remain, button still pressed — scoping holds). Isolated partition deleted (`spellFilter`/`theme`) and closed; persistent profile never navigated; `git status --porcelain public/data/` empty.
- **Tests**: `npx vitest run src/components/dice-roller/DiceStage.test.jsx` → 6/6 pass. `npx vitest run src/components/dice-roller/` → 24/24 pass (DiceRoller.test.jsx + DiceStage.test.jsx + diceUtils.test.js). `npm run lint` → zero errors, zero warnings.