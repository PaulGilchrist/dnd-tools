# bug: Fullscreen `.cover-overlay` (location maps / monster images) leaks into print output

### Summary
The fullscreen image overlay (`.cover-overlay`, shared by the Locations lane and MonsterCard) has no print-hiding coverage: printing while the overlay is open renders the fixed-position full-viewport image into the paper handout. Confirmed live on both consumers under print emulation.

### Steps to reproduce
With the dev server running (`http://localhost:5173/dnd-tools/`), either consumer reproduces it:

**Locations consumer:**
1. Open `http://localhost:5173/dnd-tools/locations?index=balders-gate` (deep link expands the card).
2. Click the **Image** button inside the expanded card — the `.cover-overlay` fullscreen map opens (image `/dnd-tools/images/balders-gate-map-player.jpg`, naturalWidth 3174).
3. With the overlay open, trigger print (`Ctrl/Cmd+P`, or Playwright `page.emulateMedia({ media: 'print' })`).

**Monster consumer (same class):**
1. Open `http://localhost:5173/dnd-tools/monsters/search?index=goblin` (card expands).
2. Click the monster image — `.cover-overlay` opens with `goblin.jpg`.
3. Print / emulate print.

### Expected behavior
The overlay is interactive chrome (a modal viewer), not handout content — it should be hidden in print output, consistent with the established print-hiding coverage: navbar/forms (`b8c79f2`), card-level controls (`1c3277a`), and state/notice buttons (`e2822bc`). A paper handout of a locations list or monster stat block should not contain a giant fixed-position map/image layer.

### Actual behavior
Under `emulateMedia({ media: 'print' })`:
- Locations overlay: `getComputedStyle(ov).display === 'flex'`, `ov.checkVisibility() === true`, inner `<img>` visible.
- Monster overlay: identical — `{ visible: true, display: 'flex', hasNoPrint: false }`.
- No `no-print` class on either overlay element; `src/styles/print.css` contains no `.cover-overlay` rule (its only overlay-adjacent hide is `body .no-print` at line 38).

### Likely location
Confident (source-read, not guessed):
- `src/components/Locations.jsx` line 52 — `<div className="cover-overlay" onClick={...}>` (no `no-print`).
- `src/components/common/MonsterCard.jsx` line 78 — same className without `no-print`.
- `src/styles/print.css` — no rule for `.cover-overlay`.
- `src/components/common/Cover.css` — shared styling for both consumers (z-index 100; navbar is z-index 1030).

### Suggested fix
One class per consumer, matching the existing convention: add `no-print` to both overlay divs (`print.css` already hides `body .no-print`). Alternative: a `@media print { .cover-overlay { display: none } }` rule in `print.css` — also fine and covers future consumers automatically; the `no-print` class approach matches `e2822bc`/`b8c79f2` precedent. Check `src/components/common/MonsterCard.test.jsx` (line ~1077 asserts on `.cover-overlay`) for any className assertions before changing.

Related UX observations from the same probe (NOT part of this bug, recorded for the improvement backlog):
- The navbar (z-index 1030) sits above the overlay (z-index 100), so the top strip of the "click anywhere to close" surface actually clicks the navbar (brand link navigates home instead of closing).
- The overlay has no Escape-key close handler — mouse click only.

### Severity
Minor UX issue — print output is degraded only when the user prints while the overlay is open (an edge case), but this is the same confirmed chrome-leak class as the three shipped print fixes and the fix is trivial. Not a data-integrity risk.

## Resolution

**Root cause confirmed as described.** The bug file's diagnosis was accurate: both `.cover-overlay` render sites lacked the `no-print` class, and `print.css` had no rule for `.cover-overlay`. The `no-print` approach was chosen (matching the `e2822bc`/`b8c79f2`/`1c3277a` precedent) rather than a dedicated `print.css` rule, because:
1. It's the established convention for all interactive chrome in this codebase (navbar, forms, card controls, notice buttons, BackToTop, etc.).
2. `print.css` already has `body .no-print { display: none; }` at line 38, so no new CSS rule was needed.
3. The class is explicit and self-documenting at the render site.

**Files changed:**
- `src/components/Locations.jsx` line 52: added `no-print` to the overlay className.
- `src/components/common/MonsterCard.jsx` line 78: added `no-print` to the overlay className.
- `src/components/Locations.test.jsx`: added regression test + mock data entry with `image` field.
- `src/components/common/MonsterCard.test.jsx`: added regression test.

**Verification:**
- Live Playwright re-verification on both consumers under `emulateMedia({ media: 'print' })`:
  - Locations: `overlayDisplay: "none"`, `overlayCheckVisibility: false`, `hasNoPrint: true`, `imgVisible: false` ✓
  - Monsters: `overlayDisplay: "none"`, `overlayCheckVisibility: false`, `hasNoPrint: true`, `imgVisible: false` ✓
- Screen media sanity check: overlay still opens/closes normally (`overlayDisplay: "flex"`, `overlayCheckVisibility: true`, click-to-close works) ✓
- Regression tests: `npx vitest run src/components/Locations.test.jsx src/components/common/MonsterCard.test.jsx` — 91 tests pass ✓
- Full common folder: `npx vitest run src/components/common/` — 573 tests pass ✓
- Lint: `npm run lint` — zero errors, zero warnings ✓
- No changes to `public/data/` ✓