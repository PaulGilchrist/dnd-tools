# bug: print stylesheet misses lane-level search bar and BackToTop (chrome leaks into print)

### Summary
`src/styles/print.css` hides the navbar and `<form>`-based filter chrome, but two pieces of interactive chrome leak into print output: the `/rules/general` sticky search bar (a bare `<div>`, not a `<form>`, so no hide selector matches it) and the global floating BackToTop button (`position: fixed`, no `no-print` class).

### Steps to reproduce
1. Dev server, navigate to `http://localhost:5173/dnd-tools/rules/general`, wait for the rules list.
2. Scroll down past 400px (so BackToTop renders), then switch to print media (devtools Rendering pane → Emulate CSS media → print, or `page.emulateMedia({media:'print'})`).
3. Inspect computed styles of `.rules-search-container`, `.rules-search-input`, `.back-to-top`.
4. CONTROL: `.navbar` in the same state computes `display: none` — the stylesheet's hiding works; these two elements are simply not covered by any selector.

### Expected behavior
Per print.css's own stated intent ("Hide interactive chrome: navbar, filters, search/version/theme controls") and its `no-print` utility convention: the lane search bar (input + match counter + ▲▼ navigation) and the BackToTop floating button should not appear in print output.

### Actual behavior
Under emulated print media on /rules/general (measured 2026-12-10):
- `.rules-search-container`: `display: block` — the sticky search band prints (opaque background, sticky at top:61px, z-index 1001; in a real print flow a sticky opaque band can also overlap content).
- `.rules-search-input`: `display: block` — an empty "Search all rules..." text input prints.
- `.rules-navigation` (▲▼ + "X / N" counter): renders whenever a search is active (`matches.length > 0`) — also uncovered, so it prints too.
- `.back-to-top`: `display: block`, `position: fixed` — the floating button prints (fixed elements are repeated/rendered by print engines).
- `.navbar`: `display: none` ✓ (control — hiding works for covered selectors).

Source-level confirmation: `.rules-search-container` is a `<div>` in `RulesSearch.jsx:153` containing a bare `<input>` (no `<form>` wrapper), and `BackToTop.jsx:25` renders `className="back-to-top"` with no `no-print` class. print.css's hide list covers only `.no-print`, `.navbar`, `.navTop-dropdown-spell-version`, `.filter-form`, `form`.

### Likely location
CONFIDENT: `src/styles/print.css` (hide list at lines 38–44) + missing `no-print` classes on `src/components/rules/RulesSearch.jsx` (`.rules-search-container`) and `src/components/common/BackToTop.jsx` (`.back-to-top`).

### Suggested fix
Preferred: add the existing `no-print` utility class to `.rules-search-container` and `.back-to-top` (component-level, survives stylesheet reordering). Alternative: extend print.css's hide list with `body .rules-search-container, body .back-to-top { display: none; }`. While there, consider whether the spells lane's Copy-link share row (an interactive button that also prints) should join the hide list — it's the same class of leak, though lower priority since it's small inline chrome.

### Severity
Minor UX issue — print/handout output is a stated feature of the stylesheet ("handout-friendly"); leaked chrome makes printed rules pages and any scrolled page uglier but breaks nothing on screen. No data risk.

## Resolution

**FIXED 2026-12-10.** Original diagnosis confirmed — root cause was exactly as guessed: print.css's hide list (`body .no-print, .navbar, .navTop-dropdown-spell-version, .filter-form, form`) had no selector matching the lane search bar (a bare `<div>`, not a `<form>`) or the fixed BackToTop button, and neither component carried the `no-print` utility class (which had zero component consumers before this fix).

### Fix (preferred option from the bug file: component-level `no-print` classes)
- `src/components/rules/RulesSearch.jsx` — `.rules-search-container` → `className="rules-search-container no-print"` (hides the whole sticky band: input + match counter + `.rules-navigation` ▲▼ nav, all of which live inside it).
- `src/components/common/BackToTop.jsx` — `className="back-to-top"` → `className="back-to-top no-print"`.
- `src/components/spells/Spells.jsx` — the lower-priority same-class leak: `.spell-share` Copy-link share row → `className="spell-share no-print"`.

No print.css change needed — `body .no-print` (specificity 0,1,1) already outranks the component class rules (0,1,0).

### Verification (live Playwright, print emulation per the playbook's Print-layout probe)
Repro re-run on `/rules/general` (scrolled to 800px so BackToTop renders, search "action" active so `.rules-navigation` renders), `page.emulateMedia({media:'print'})`:
- BEFORE: `.rules-search-container` `display:block` (sticky/1001), `.rules-search-input` `block`, `.rules-navigation` `flex`, `.back-to-top` `block/fixed`; `.navbar` control `none` ✓.
- AFTER: `.rules-search-container` `display:none` + `checkVisibility()=false` + zero rect; `.rules-search-input`/`.rules-navigation`/`.match-counter` `checkVisibility()=false` + zero rects (subtree hidden by the ancestor — their own computed display stays `block`/`flex` by CSS design, so the child check must be `checkVisibility()`/rect, not computed display); `.back-to-top` `display:none`; `.navbar` control `none` ✓; CONTENT control `.rules-flow-container` still `rendered:true` ✓.
- `/spells`: `.spell-share` print → `display:none`/not rendered; screen → `flex`/rendered ✓.
- Screen restore on both lanes: search bar + match nav + BackToTop all `checkVisibility()=true` and functional ✓.

### Tests / lint
- New `src/components/common/BackToTop.test.jsx` (3 tests: hidden at scrollY 0, rendered past 400px, carries `back-to-top no-print`) — jsdom doesn't apply print.css, so the class lock is the unit-level contract; visibility itself is verified by the live computed-style probe above.
- `src/components/rules/RulesSearch.test.jsx` — new "print chrome (no-print)" test locking `no-print` on `.rules-search-container` (existing `toHaveClass` convention).
- `src/components/spells/Spells.test.jsx` — new test locking `no-print` on `.spell-share` in the copy-link describe.
- `npx vitest run` on all three files: 43 tests passed. `npm run lint`: zero errors, zero warnings.
- `git status --porcelain public/data/`: clean. localStorage snapshot/diff: 8 keys, zero changes.