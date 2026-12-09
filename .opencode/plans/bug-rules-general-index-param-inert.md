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