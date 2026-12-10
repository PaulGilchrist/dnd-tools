# Bug: Clicking a rule on /rules/general writes ?index= that nothing consumes (inert control + dead deep links)

### Summary
Every rule/subsection item on `/rules/general` is clickable and navigates to `/rules/general?index=<rule-index>`, but no code on that page reads the `index` param — the click produces no observable change beyond the URL, and cold-loading such a URL (a "shareable" link) does nothing: no scroll, no highlight, no expansion.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/rules/general` and wait for the full rules flow to render.
2. Click any rule heading (e.g. the "Special Types of Movement" subsection).
3. Observe: URL becomes `http://localhost:5173/dnd-tools/rules/general?index=special-types-of-movement`. Nothing else happens — no scroll to the item, no highlight, no visual acknowledgment of the click (the item was already on screen; the only delta is the address bar).
4. Cold-load `http://localhost:5173/dnd-tools/rules/general?index=special-types-of-movement` in a fresh state: `window.scrollY === 0`, `#special-types-of-movement` sits at top≈1374px (below the 883px fold), no `active`/highlight class is applied. The link is inert.
5. Control probe: the ▲▼ match-navigation buttons and ↑↓ keys DO scroll (verified earlier in session), so scrolling machinery exists on the page — it is simply not wired to `?index=`.

### Expected behavior
Either (a) clicking a rule scrolls/anchors to it and `?index=` deep links work like every other lane (`/spells`, `/magic-items`, `/monsters/search` all expand+scroll from `?index=`), or (b) items are not clickable and no param is written.

### Actual behavior
Click writes a param that has zero consumers; deep links to rules silently do nothing.

### Likely location
Confident: `src/components/rules/RulesSearch.jsx` line 150–152 (`handleRuleClick` → `navigate(\`/rules/general?index=${ruleIndex}\`)`) and `src/components/rules/RuleSearchItem.jsx` (whole-item `onClick`). Grep confirms `Rules.jsx`/`RulesSearch.jsx` never call `useSearchParams` — unlike Conditions/Feats/Races/PlayerClasses, which all derive `shownCard` from `?index=`.

### Suggested fix
Add the standard cold-load effect to `Rules.jsx`/`RulesSearch.jsx`: read `index` from `searchParams`, and once `flatRules` render, `document.getElementById(index)` + `scrollIntoView` (reuse `src/data/utils.js`), optionally flashing a highlight class. Items already carry `id={item.index}`, so the anchor target exists.

### Severity
Minor UX issue / dead affordance — clickable items implying navigation that never happens; shared rule links (a plausible support flow: "see the grappling rule") land recipients at the top of a 100k+px page with no way to find the target except re-searching.

## Resolution

**FIXED 2026-12-09.** Root cause confirmed exactly as guessed: `handleRuleClick` in `src/components/rules/RulesSearch.jsx` navigated to `/rules/general?index=<rule-index>` and **nothing consumed the param** — neither `Rules.jsx` nor `RulesSearch.jsx` called `useSearchParams`. Verified live before touching code: cold load of `?index=special-types-of-movement` left `scrollY === 0` with the target at top≈1374px (below the fold), and a JS click (no Playwright auto-scroll) from the top left `scrollY === 0` with only the URL changing.

One addition to the original diagnosis: the suggested fix's "reuse `src/data/utils.js` `scrollIntoView`" would have been wrong **for this page**. That util lands targets at the 61px navbar offset, but `/rules/general` has a floating sticky search bar (`.rules-search-container`, sticky at top:61px, ~68px tall / ~128px with match-nav buttons, opaque, z-index 1001) — a 61px landing hides the target entirely behind it. The page's own established scroll mechanism is `scrollToMatch` (used by the verified-working ▲▼/↑↓ match nav), which computes `elementTop − sticky-header height`. That is what the fix reuses.

### Fix

`src/components/rules/RulesSearch.jsx`:
- Extracted the body of `scrollToMatch` into a module-level `scrollToRuleElement(ruleIndex)` helper (same pattern as the file's existing module-level `searchReducer`), and `scrollToMatch` now delegates to it.
- Fixed the offset math in the shared helper: `elementTop − headerHeight` → `elementTop − 61 − headerHeight`. The old formula landed targets at `headerHeight` px from the viewport top, i.e. with their top ~61px hidden behind the sticky bar (pre-existing quirk that also affected ▲▼ match nav — its own comment always said "just below the sticky header"; measured live: match landed at top 141.8 with bar bottom 189). Both consumers now land fully below the bar.
- Added `useSearchParams` + `shownRule` derivation (same `[\s+]` → `-` normalization as Spells/Conditions) and a `useEffect` keyed on `[shownRule]` that does `requestAnimationFrame(() => scrollToRuleElement(shownRule))` — fires on cold load and whenever the click-written param changes. No loading race: `Rules.jsx` gates rendering on `rulesLoading`, so `flatRules` (and the `id={item.index}` anchors) exist when `RulesSearch` mounts.

`src/components/rules/RulesSearch.test.jsx` (new — first test file for this component):
- Real `MemoryRouter` + `Routes` (Conditions.test convention) so the click→navigate→`?index=`→scroll chain runs for real; `requestAnimationFrame` captured (not run synchronously) so tests can stub jsdom-zero element geometry before the scroll callback reads it; `window.scrollTo` spied (utils.test convention).
- 5 tests: cold-load deep link scrolls with exact offset math (500 + 0 − 61 − 128 = 311); no scroll without `?index=`; unknown index no-ops without crashing; **clicking an item scrolls it into view** (the exact broken behavior); ▼ match-nav still scrolls (regression lock on the refactored shared helper).

Single-lane module: `/rules/general` is the only general-rules route (no 2024 sibling component; `flattenRules` version-filters by the `rules` field). Command palette has no rules entry type, so no palette interaction.

### Verification

- **Repro before fix**: cold load `?index=special-types-of-movement` → `scrollY 0`, target top 1374.3 (below fold), no highlight; JS click → URL gained `?index=` but `scrollY` stayed 0. Bug confirmed exactly as filed.
- **Repro after fix**: cold load same URL → `scrollY 1245.5`, target top 142.8 ≥ sticky-bar bottom 129, heading "Special Types of Movement" fully visible (screenshot-confirmed). Click "Resting" from top → `?index=resting`, `scrollY 3647`, target top 142.8 ≥ bar bottom, heading "Resting" visible.
- **Adjacent sanity**: search "grappling" → 1 match / 2 marks; ▼ scrolled to `making-an-attack` at top 202.8 ≥ bar bottom 189 (previously landed at 141.8, title hidden — the offset fix improved this too); Escape still clears search and removes the nav row; 0 console errors.
- **Tests**: `RulesSearch.test.jsx` 5/5; touched-area run `src/components/rules/` = 39 files / 291 tests pass; `npm run lint` clean (0 errors, 0 warnings).
- **Hygiene**: `git status --porcelain public/data/` empty; no localStorage keys created or changed (rules-general has no filter persistence; version toggle/bookmarks/theme untouched) — nothing to clean.
