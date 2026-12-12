# bug-mobile-abilities-grid-fixed-width-overflow

### Summary
On mobile-width viewports (<~396px) the expanded monster stat-block ability-score grid overflows the viewport: `.abilities` carries a hardcoded `width: 370px` inside a `width: 100%` card, so its six `1fr` columns cannot shrink — the CHA column is clipped at the initial view and the WHOLE document pans horizontally (docScrollWidth 396 at a 375px viewport).

### Steps to reproduce
1. With a mobile-width viewport (e.g. 375×667), open `http://localhost:5173/dnd-tools/monsters/search?index=tarrasque` (dev server; any monster with an ability-score block works — `?index=beholder` reproduces identically).
2. Observe the six-column ability grid (STR/DEX/CON/INT/WIS/CHA): the CHA column and its value are cut off at the right viewport edge.
3. Try to pan the page: `document.documentElement.scrollWidth` is 396 at a 375px viewport — the entire document scrolls sideways (navbar included), with no scroll affordance; the clipped column is only reachable by that hidden horizontal pan.
4. Control: at 1280×720 the same card renders with no overflow (`docScrollWidth` 1280, `.abilities` right edge 526) — the defect is width-specific, not a data or render failure.

### Expected behavior
The ability grid is a responsive `grid-template-columns: 1fr 1fr 1fr 1fr 1fr 1fr` layout inside a full-width card; it should shrink to the card's content box (~353px at a 375px viewport) and keep all six columns visible with no document-level horizontal scroll.

### Actual behavior
`.abilities` computes to a fixed 370px width at x=26 → right edge 396 > viewport 375. `document.documentElement.scrollWidth` = 396 (tarrasque) / 396 (beholder): the page pans horizontally and the CHA column ("CHA / 11 (0") is half-clipped in the initial view. Screenshot evidence: `.playwright-mcp/qa-run46-monster-375.png` (gitignored dir). Defect window: viewports narrower than ~396px (375 and 390-class phones affected; 414+ fits).

### Likely location
Confident: `src/App.css:6-10` — `.abilities { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr 1fr 1fr; width: 370px; }`. The fixed `width: 370px` defeats the `1fr` tracks and the responsive `.card { width: 100% }` contract (`src/App.css:20-25`). Sole consumer: `src/components/common/MonsterAbilityScores.jsx:21` (`<div className="abilities">`). No media query overrides the width anywhere in the CSS (grep-verified). Local code fix — NOT upstream data.

### Suggested fix
Replace the fixed width with a fluid bound, e.g. `width: 100%` (or `max-width: 370px`) on `.abilities` in `src/App.css`. The `1fr` tracks then shrink to the card's content box (~59px per column at 375px — tight but legible; the cells are centered text). Verify at 375 and 390 widths that all six columns render with `document.documentElement.scrollWidth === viewport`, and re-run the desktop landing/print probes (the grid is inside expanded card bodies, which print audits treat as mid-card content). If 59px columns prove too cramped for the `30 (+10)` value strings, a fallback is `grid-template-columns: repeat(3, 1fr)` under a `@media (max-width: 480px)` block — but the one-line fluid-width fix is the minimal change.

### Severity
Broken feature — the ability scores are core stat-block content; on any phone-width viewport a sixth of the grid is clipped in the initial view and readable only via a discover-less whole-document horizontal pan. Not a data-integrity risk (all data renders; desktop/print unaffected), but the mobile layout of the flagship reference content is objectively broken at those widths. One-line CSS fix.

## Resolution

**Outcome: FIXED** — root cause confirmed exactly as located (not stale): `src/App.css` `.abilities` carried `width: 370px`, which defeated the six `1fr` tracks inside the `width: 100%` card. Reproduced live pre-fix at 375×667 on `?index=tarrasque`: `.abilities` computed 370px at x=26 → right 396, `document.documentElement.scrollWidth` 396 > 375, CHA cell ("CHA 11 (0)") right edge 396 — clipped.

**Fix (one line)**: `src/App.css` `.abilities` — `width: 370px` → `max-width: 370px`. The fluid-bound pattern already used by `.filter-form`/`form` in the same file: the grid keeps its 370px width wherever the card content box is wider (desktop pixel-identical) and shrinks to the content box on narrow viewports. The bug file's `width: 100%` alternative would have changed desktop rendering (grid would stretch across wide cards); `max-width` is the conservative minimal change.

**Dual-ruleset check**: sole consumer is `src/components/common/MonsterAbilityScores.jsx` (shared component; monster search is version-agnostic over the consolidated `monsters.json`) — one CSS fix covers both rule versions; no sibling 2024 file needed the same change.

**Files changed**:
- `src/App.css` — `.abilities` width bound (the fix).
- `src/App.test.js` (new) — source-level regression lock (`printFieldInfoTable.test.js` precedent; jsdom has no computed-CSS seam): exactly one `.abilities` rule, NO fixed `width` declaration (regex excludes `max-width`/`min-width`), fluid `max-width` bound present, six `1fr` tracks kept, and consumer-side non-vacuity (`MonsterAbilityScores.jsx` still renders `className="abilities"`). Negative-verified: the pre-fix CSS (`width: 370px`) fails 2/5 tests; the fix passes 5/5.

**Verification (live, Playwright, fresh isolated `qa-fix-abilities` partition — keys `theme`/`monsterFilter` discarded with the tab close; persistent profile untouched)**:
- 375×667 tarrasque (repro re-run, full reload): `docScrollWidth` **375 === viewport** (no document pan), `.abilities` **333px** (the card's actual content box — the bug file's ~353px estimate was slightly off; contract unaffected), all 6 cells render, CHA "CHA 11 (0)" right edge **359 < 375** — fully visible.
- 390×667: `docScrollWidth` **390 === viewport**, grid 348px.
- Tiamat at 375 (widest value strings, `30 (+10)`): all six 56px columns fit inside the 333px grid — tracks do NOT inflate, `docScrollWidth` 375, last cell right 359.
- Desktop control 1280×720: `.abilities` width **370px**, right edge **526** — identical to the pre-fix desktop value recorded in the bug file (zero desktop regression).
- Print emulation at 375: grid stays fluid (333px), `docScrollWidth` 375 — print audits unaffected.

**Test/lint**: `npx vitest run src/App.test.js` → 5/5 pass; adjacent `MonsterAbilityScores.test.jsx` + `MonsterCard.test.jsx` → 100/100 pass; `npm run lint` → zero errors/warnings. `git status --porcelain public/data/` empty.