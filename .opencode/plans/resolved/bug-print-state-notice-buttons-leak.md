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

## Resolution

**FIXED — 2026-12-10.** The black-box diagnosis was correct: all four named buttons render outside any `.card` (bare `<button>` inside `.state-message` / inside `.alert` notices), so print.css's `body .card button` hide rule never reached them, and none carried the `no-print` class that `body .no-print { display: none }` matches.

**Scope note (one addition beyond the four named buttons):** the same bug class also covers the error-state "Try again" buttons in the four filter lanes (`Spells.jsx`, `MonsterSearch.jsx`, `MagicItems.jsx`, `EquipmentItems.jsx` — StateMessage-based states with an interactive retry button, identical leak). The bug file's own suggested CSS alternative (`body .state-message button`) was written to cover exactly that class, so the fix closes the whole class rather than leaving identical leaks 20 lines away in each lane.

**Fix:** followed the `b8c79f2` precedent — added the `no-print` utility class (already matched by print.css's `body .no-print` rule) to each of the eight buttons. No print.css change needed; message/notice TEXT still prints (informational), only the buttons hide.

Files changed (8 components + 8 co-located regression tests):
- `src/components/common/EmptyFilterState.jsx` / `.test.jsx` — Reset filters button
- `src/components/common/DeepLinkHiddenNotice.jsx` / `.test.jsx` — Reveal button
- `src/components/common/VersionGatedContentNotice.jsx` / `.test.jsx` — Switch-to-<version> button
- `src/components/common/ErrorBoundary.jsx` / `.test.jsx` — Try again button
- `src/components/spells/Spells.jsx` / `Spells.dataError.test.jsx` — error-state Try again
- `src/components/monsters/MonsterSearch.jsx` / `MonsterSearch.dataError.test.jsx` — error-state Try again
- `src/components/magic-items/MagicItems.jsx` / `MagicItems.dataError.test.jsx` — error-state Try again
- `src/components/equipment-items/EquipmentItems.jsx` / `EquipmentItems.dataError.test.jsx` — error-state Try again

Tests mirror the `BackToTop.test.jsx` print-chrome convention: regression comment + `toHaveClass('no-print')` lock (jsdom does not apply print.css — the live print-emulation probe is the visibility verification).

**Verification:**
1. Pre-fix repro confirmed live (2024 version, `spellFilter2024` zero-match + `?index=fire-bolt`, print emulation): Reveal `checkVisibility() === true` / `display: block`; Reset filters `checkVisibility() === true` / `display: inline-block`; navbar hidden; texts visible — exactly as filed.
2. Post-fix repro re-run (fresh page load): Reveal and Reset filters both `checkVisibility() === false` / `display: none`; `.state-title`, `.state-text`, and `.deep-link-hidden-notice-text` all still `checkVisibility() === true`; navbar still hidden.
3. Adjacent-behavior sanity: network-failure probe (`page.route('**/dnd-tools/data/**', abort)` + reload) rendered the spells error state; its "Try again" button was screen-visible pre-print (`checkVisibility() === true`) and print-hidden (`display: none`, `checkVisibility() === false`) with the error text still visible. After unroute + filter restore, the lane rendered normally (394 cards under 2024).
4. `npx vitest run` on the 8 touched test files: 35 passed. Full touched folders (`common`, `spells`, `monsters`, `magic-items`, `equipment-items`): 61 files / 958 tests passed. `npm run lint`: zero errors, zero warnings.
5. `git status --porcelain public/data/`: clean (no data changes). localStorage restored exactly to the pre-probe snapshot (`spellFilter2024` original default filter; `ruleVersion` untouched at '2024'; key set unchanged).