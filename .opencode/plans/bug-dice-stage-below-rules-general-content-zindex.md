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