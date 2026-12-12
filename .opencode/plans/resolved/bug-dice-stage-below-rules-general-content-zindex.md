# bug-dice-stage-below-rules-general-content-zindex

### Summary
On the rules-general lane (`/rules/general`) the rolled die is **completely invisible and cannot be dismissed**: the dice overlay (`.dice-stage`, `z-index: 999`) renders *below* the lane's sticky content wrapper (`.rules-search-wrapper`, `z-index: 1000`), so the opaque page content paints over the die and intercepts clicks on its dismiss hit-box. The tray button highlights as if a roll happened, but no die ever appears and the stuck state can only be cleared by reloading or navigating to another lane. All other lanes (spells, magic-items, monsters/search, equipment-items) are unaffected.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/rules/general` (the dice tray is always visible bottom-left).
2. Click any die button, e.g. `.dice-roll-btn[aria-label="Roll a d20"]`.
3. Wait for the roll to settle (`.dice-result.shown` appears with e.g. "d20: 2").
4. Observe: the tray button is highlighted (active), the result badge exists in the DOM, but **no die is visible anywhere on screen** — it is painted behind the opaque "General Rules" content cards.
5. Try to dismiss the die by clicking it (`.dice-hit`): the click is intercepted by the page content (a rules `<h5>`/`<p>` inside `.rules-search-wrapper`) and never reaches the hit-box; the die stays on screen indefinitely.
   - Control probe: a direct `element.click()` on `.dice-hit` (bypassing hit-testing) DOES dismiss it — proving the `onDismiss` handler is wired correctly and the failure is purely the z-index/stacking collision, not a broken handler.
6. Control (works): repeat steps 2–5 on `http://localhost:5173/dnd-tools/spells`, `/magic-items`, `/monsters/search`, or `/equipment-items` — there the die is visible above the content and `elementFromPoint` at the die's center returns `BUTTON.dice-hit`, and a real click dismisses it.

### Expected behavior
The rolled die should render above the page content on every lane (it is a full-window overlay meant to float over whatever is loaded), and its dismiss hit-box should be clickable — as it is on every other lane.

### Actual behavior
- On `/rules/general`: `document.elementFromPoint(dieCenterX, dieCenterY)` returns a content element (`H5` / `P` inside `.rules-search-wrapper`), not `.dice-hit`. A real `locator.click()` on `.dice-hit` times out with "…intercepts pointer events". The die is visually hidden behind the opaque content cards (verified by screenshot — tray button lit, zero die on screen).
- Stackings confirmed live: `.dice-stage` computed `z-index: 999` (`position: fixed`); `.rules-search-wrapper` computed `z-index: 1000` (`position: sticky`). The rules content (`.rules-flow-container` and its cards/paragraphs) is a descendant of that wrapper, so the whole content area sits in a stacking context above the dice overlay.
- On the control lanes the same probe returns `BUTTON.dice-hit` at the die's center and the click dismisses (stage count → 0).
- No console errors in either case.

### Likely location
A z-index collision between two pre-existing/independent stylesheets:
- `src/components/dice-roller/DiceRoller.css` — `.dice-stage { z-index: 999 }` (the full-window overlay).
- `src/components/rules/RulesSearch.css` — `.rules-search-wrapper { z-index: 1000; position: sticky }` (and the match-counter/nav at `z-index: 1001`).

The dice stage (999) was chosen to sit below the fixed navbar (Bootstrap `.fixed-top`, 1030) and modals (1050+), but it lands *below* the rules-general lane's content chrome (1000/1001), which no other lane's content container exceeds. Confident about the location (read both CSS files; reproduced live with the stacking computed styles).

### Suggested fix
Raise the dice overlay above the content-area chrome but keep it below the navbar/modals. Concretely, bump `.dice-stage` from `999` to a value greater than the rules wrapper/counter (1000/1001) and BackToTop (1000) but less than the navbar (1030) — e.g. `1010`. Consider raising `.dice-roller` (the tray, currently `1000`) to the same band for robustness (it currently only wins over the rules wrapper by DOM order, which is fragile). Do NOT lower `.rules-search-wrapper` — its sticky z-index is load-bearing for the search bar staying above scrolling content. After the change, verify: die visible + clickable on `/rules/general`, and still below the navbar and any modal/cover overlay (1030/1100/2000). A regression test could assert `.dice-stage` z-index > `.rules-search-wrapper` z-index, or a component test that the stage stacks above a `z-index:1000` sibling.

### Severity
broken feature (lane-specific) — on `/rules/general` the dice roller's core roll → see → dismiss loop is entirely non-functional: the die is invisible (painted behind opaque content) and its dismiss hit-box is unclickable, leaving a stuck state with no in-lane remedy (reload or leave the lane). It is not app-wide (spells/magic-items/monsters/equipment all work), and there is no data-integrity risk, but a whole lane's worth of the shipped feature is broken, which is more than a cosmetic UX nit.

## Resolution

**Fixed 2026-12-12.** The original diagnosis was correct and verified against the current snapshot — no staleness: `DiceRoller.css` shipped `.dice-stage { z-index: 999 }` while `RulesSearch.css` ships `.rules-search-wrapper { z-index: 1000; position: sticky }` (line 6) and `.rules-search-container { z-index: 1001 }`. Pre-fix repro re-confirmed live in an isolated browser partition before touching code: computed stage z-index 999 vs wrapper 1000; `document.elementFromPoint` at the die's center returned a content `<p>` inside `.rules-search-wrapper`; a real `locator.click()` on `.dice-hit` timed out ("intercepts pointer events"); a synthetic `el.click()` dismissed fine (handler intact — pure stacking collision). Not a data bug (`public/data/` untouched; `git status --porcelain public/data/` empty).

**Fix** — raised the whole dice component into the repo's established gap between content-area chrome (1000/1001) and the Bootstrap navbar (1030), per the suggested fix:
- `src/components/dice-roller/DiceRoller.css` — `.dice-stage` 999 → **1010**; `.dice-roller` (tray) 1000 → **1010** (the bug file's robustness suggestion: the tray previously tied the wrapper's 1000 and won only by DOM order — `DiceRoller` mounts after `<Routes>` in `App.jsx`; at equal 1010 the stage still paints above the tray because it renders later inside `DiceRoller.jsx`). Header comment now documents the band. `.rules-search-wrapper` left untouched (its sticky z-index is load-bearing).
- Band choice: 1010 sits strictly above every content-area chrome value in the repo (wrapper 1000 / container 1001 / BackToTop 1000) and strictly below navbar 1030, modals 1050+, cover overlay 1100, command palette 2000. The repo has no z-index tokens (literal values are the convention); the cover-overlay raise (100 → 1100, "above the navbar, below the palette") is the same band-selection precedent.
- `src/components/dice-roller/DiceRoller.stacking.test.js` (new) — source-level regression lock mirroring `theme.tokens.test.js` / `printTokens.test.js` (jsdom never applies stylesheets): parses the shipped CSS and asserts `.dice-stage` and `.dice-roller` paint strictly above the rules wrapper (1000) and search container (1001), the tray no longer ties the wrapper, both stay strictly below navbar 1030 / cover 1100 / palette 2000; counter-locks keep the wrapper at its load-bearing sticky 1000 and the stage `position: fixed`; a non-vacuity describe requires exactly one z-index declaration per stacked selector. Proven against the pre-fix value: temporarily restoring 999 fails 4 of 19 tests.

**Verification**
- Repro re-run post-fix on `/rules/general`: computed stage/tray z-index 1010; `elementFromPoint` at the die center returns `BUTTON.dice-hit`; a real `locator.click()` on `.dice-hit` dismisses (stage/hit/badge unmount, tray `aria-pressed` → false); screenshot shows the d20 (face 17) and its "d20: 17" badge painted above the opaque General Rules content.
- Control lane `/spells`: d6 roll → `.dice-result.shown` badge, die center hit-tests to `.dice-hit`, real click dismisses — loop healthy.
- Band audit (computed z-index reads): stage 1010 < navbar 1030 < cover overlay 1100 (Locations Image-button overlay) < command palette 2000 (Ctrl+K); modals (Bootstrap 1050+) sit above the dice band (no in-app modal UI to read live; 1010 < 1050 by value).
- Tests: new lock 19/19 pass; pre-fix counter-proof 4 failures at 999; whole `src/components/dice-roller/` folder 43/43 pass (4 files); `npm run lint` zero errors/warnings.
- Cleanup: the two localStorage keys written during probes in the isolated partition (`spellFilter`, `theme`) removed and the partition closed; persistent profile untouched.