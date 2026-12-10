# Bug: Interactive action buttons in empty/error/deep-link states leak into print output

### Summary
The `no-print`/print-hide coverage added for card-level controls (`1c3277a`) and lane chrome (`b8c79f2`) does not cover the action buttons rendered inside `StateMessage`-based states and notice banners: the empty-state "Reset filters" button, the DeepLinkHiddenNotice "Reveal" button, the VersionGatedContentNotice "Switch to …" button, and the ErrorBoundary "Try again" button all print as visible interactive buttons on a paper handout.

### Steps to reproduce
1. Dev server running; open `http://localhost:5173/dnd-tools/spells`.
2. In the page: `localStorage.setItem('spellFilter2024', JSON.stringify({castingTime:'All',class:'Cleric',levelMin:0,levelMax:9,name:'zzzznomatch',status:'All'}))` (rule version 2024), then navigate to `http://localhost:5173/dnd-tools/spells?index=fire-bolt`. Both the "No spells match your filters" empty state (with Reset filters button) and the "Fire Bolt is hidden by your current filters…" notice (with Reveal button) render.
3. Emulate print media (Playwright `page.emulateMedia({media:'print'})`, or Ctrl/Cmd+P preview).
4. Inspect the buttons' computed visibility.

### Expected behavior
Interactive chrome never belongs in a print handout (the stated intent of `src/styles/print.css`: "Hide interactive chrome"). "Reset filters" and "Reveal" should be hidden in print, like the navbar, filter forms, card checkboxes, BackToTop, and the rules search bar.

### Actual behavior
Under print emulation both buttons remain visible:
- Reset filters: `checkVisibility() === true`, computed `display: inline-block`
- Reveal (`.deep-link-hidden-notice-button`): `checkVisibility() === true`, computed `display: block`

`print.css` hides `body .card .form-check, body .card button` — these buttons render OUTSIDE any `.card` (EmptyFilterState renders a bare `<button>` inside `.state-message`; the notices render bare buttons inside `.alert` divs), and none of the four buttons carries a `no-print` class.

### Likely location
Confident:
- `src/components/common/EmptyFilterState.jsx` — Reset button has no `no-print` class
- `src/components/common/DeepLinkHiddenNotice.jsx` — `.deep-link-hidden-notice-button` no `no-print`
- `src/components/common/VersionGatedContentNotice.jsx` — `.version-gated-switch-button` no `no-print` (structurally identical; not separately probed live)
- `src/components/common/ErrorBoundary.jsx` — "Try again" button (StateMessage child) no `no-print` (structurally identical; not separately probed live)
- `src/styles/print.css` — hide rules only target `.card`-scoped buttons

### Suggested fix
Follow the `b8c79f2` precedent: add the `no-print` class to each of the four buttons (or add a single `print.css` rule `body .state-message button, body .deep-link-hidden-notice-button, body .version-gated-switch-button { display: none; }`). The message TEXT should still print (it is informational); only the buttons should hide. Verify with the print-emulation recipe in the playbook (`checkVisibility()`, not raw computed display).

### Severity
Minor UX issue — print output only; no functional or data impact. Same class as the already-fixed `bug-print-css-lane-search-backtotop-leak.md`, so it is a coverage gap in the print-hide sweep rather than a new failure mode.