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