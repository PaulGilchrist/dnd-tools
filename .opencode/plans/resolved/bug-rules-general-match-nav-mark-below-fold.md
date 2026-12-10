# bug-rules-general-match-nav-mark-below-fold

### Summary
Match navigation (▲▼ buttons, ArrowUp/Down, Alt+J/K) on `/rules/general` scrolls the matched RULE SECTION's top below the sticky search bar, but the actually-highlighted match text (`mark.search-highlight`) can sit hundreds — sometimes thousands — of pixels below the fold inside long sections. For the query "saving throw", 8 of 21 matches (38%) land with their highlighted text completely off-screen; the user sees a section heading with no visible indication of where the match is.

### Steps to reproduce
1. With rule version 5e or 2024 (lane is version-agnostic for search), open `http://localhost:5173/dnd-tools/rules/general`.
2. Type `saving throw` into the search input (`.rules-search-input`). The counter shows "1 / 21" and 93 `<mark>` highlights render across 21 sections.
3. Press ArrowDown (or click ▼) to go to match 2 of 21.
4. Observe: the page scrolls `#vision-and-light` (an 807px-tall section) to `rect.top = 189` (just below the 128px sticky bar + 61px navbar). The match's `<mark>` ("saving throw") is at `rect.top = 952` — 232px BELOW the 720px viewport fold. Zero marks are visible.
5. Worst case in the same query: match 20 (`#traps`, 5086px tall) — the mark's predicted viewport position is 2526px against a 720px fold.

Measured offline model (verified against two live landings, predicted == measured exactly): after nav-scroll the element top sits at 189, so `markViewportY = 189 + (markDocY − elementDocY)`. All 21 matches for "saving throw":

| # | element | height | mark offset | predicted mark Y | visible? |
|---|---|---|---|---|---|
| 2 | vision-and-light | 807 | 763 | 952 | NO |
| 10 | actions-in-combat | 1549 | 701 | 890 | NO |
| 12 | damage-and-healing | 3251 | 2093 | 2282 | NO |
| 14 | movement-and-position | 2175 | 1954 | 2143 | NO |
| 15 | casting-a-spell | 3417 | 1611 | 1800 | NO |
| 17 | sentient-magic-items | 2391 | 2302 | 2491 | NO |
| 20 | traps | 5086 | 2337 | 2526 | NO |
| 21 | between-adventures | 1717 | 1152 | 1341 | NO |

(The other 13 matches land with the mark visible: e.g. #1 travel-pace → 383, #3 food-and-water → 512, #4 interacting-with-objects → 451.)

### Expected behavior
Navigating to match N brings match N's highlighted text into view (below the sticky bar), the way browser find-in-page or an editor's match navigation does. The whole point of the ▲▼/Alt+J/K affordance is to jump the user to the matched sentence.

### Actual behavior
The scroll targets `document.getElementById(ruleIndex)` — the section element's TOP — via `scrollToRuleElement`. The mark can be anywhere inside the (often very tall) section. For long sections the highlighted text is off-screen and there is no other visual cue that the user is "at" the match (the counter reads "2 / 21" but nothing on the page indicates the current match).

### Likely location
CONFIDENT (source read): `src/components/rules/RulesSearch.jsx` — `scrollToRuleElement(ruleIndex)` (lines 27–50) computes `elementTop - 61 - headerHeight` from the element's top and never looks at the `mark.search-highlight` descendant. `scrollToMatch` (lines 75–82) calls it with `match.ruleIndex`. The marks themselves are rendered by `RuleSearchItem` (`isHighlighted` + `highlightText` in `ruleSearchUtils.js`), so at nav time the mark exists in the DOM inside the target element.

### Suggested fix
In the match-navigation path only (`scrollToMatch`), prefer the first mark descendant as the scroll target:

```js
const element = document.getElementById(match.ruleIndex);
const mark = element?.querySelector('mark.search-highlight');
const target = mark || element;   // fall back to the element top
const targetTop = target.getBoundingClientRect().top + window.pageYOffset;
window.scrollTo({ top: Math.max(0, targetTop - 61 - headerHeight), behavior: 'smooth' });
```

Keep the cold deep-link path (`?index=` effect, line 86–90) scrolling to the element top — its documented contract is the 61px section landing, and no marks exist on a cold load anyway (no query typed). Note the smooth-scroll settle time: long scrolls need poll-to-stability before asserting landings (playbook pitfall). A regression test can follow the jsdom geometry-stub + deferred-rAF pattern from `RulesSearch.test.jsx` (assert the scroll target is the mark's docY − 61 − headerHeight for a stubbed tall element with a mark deep inside).

### Severity
Minor UX issue — the feature is not broken (counter, section targeting, and highlighting all work; nothing is data-corrupting), but its core promise ("jump to the match") fails for 38% of matches on a common query, with no fallback cue. Users must manually scroll long sections to find the highlighted text.

## Resolution

**FIXED 2026-12-10.** The black-box diagnosis was confirmed exactly — repro live pre-fix: "saving throw" → 1 / 21, 93 marks; ArrowDown → match 2/21 landed `#vision-and-light` (807px) at `rect.top ≈ 203` with its first `mark.search-highlight` at viewport Y ≈ **966** (246px below the 720px fold; mark offset 763 matched the offline model exactly).

**What was wrong:** `scrollToRuleElement` (`RulesSearch.jsx`) computed the scroll target from the section element's TOP and never looked at the `mark.search-highlight` descendant; `scrollToMatch` called it with `match.ruleIndex`. Exactly as filed.

**Fix implemented** (matches the suggested approach, structured as a refactor to keep one scroll-math site):
- Extracted `scrollElementIntoView(element)` from `scrollToRuleElement` — identical math (`docTop − 61 − header.offsetHeight`); `scrollToRuleElement(ruleIndex)` now delegates (`scrollElementIntoView(document.getElementById(ruleIndex))`).
- `scrollToMatch` now targets the first `mark.search-highlight` inside the matched element, falling back to the element top when no mark rendered (`element?.querySelector('mark.search-highlight') || element`). The fallback is defensive: `findRuleMatches` searches TAG-STRIPPED text while `RuleSearchItem` highlights RAW HTML, so a query split by markup can match without a mark. (Current data has no such case — all 21 "saving throw" matches render marks — verified against `public/data/rules.json`; there is no `2024/rules.json`, the lane is one version-tagged dataset and one component, so no dual-ruleset sibling needed the fix.)
- The `?index=` deep-link / click-to-anchor path deliberately still lands the section top (documented contract) — untouched.

**Files changed:**
- `src/components/rules/RulesSearch.jsx` — the fix.
- `src/components/rules/RulesSearch.test.jsx` — `stubGeometry` now also stubs a rendered mark's rect (`markTop`, default = element top); new mock rule whose query match exists only after tag-stripping (no-mark fallback scenario); three new tests: mark-target deep inside a tall section (asserts `1263 − 61 − 128 = 1074`, NOT the section-top 311), element-top fallback when no mark renders, and click-to-anchor still landing the section top when marks render.
- `src/components/rules/RulesSearch.shortcuts.test.jsx` — same mark stubbing applied to its local `stubGeometry` copy (its ArrowDown test asserts a landing with the "movement" mark rendered).

**Verification:**
- Negative-verified: with `scrollToMatch` temporarily reverted to pre-fix behavior, the new mark-target test FAILS; with the fix it passes.
- Live re-run (Playwright, 720px viewport, fresh loads): match 2/21 → mark at viewport Y **203** (was 966); worst-case match 20/21 `#traps` (5086px) → mark at viewport Y **189** (pre-fix predicted 2526); deep-link/click-to-anchor contract preserved — `#food-and-water` settles `rect.top 129.05` = 61 + 68px bar (sub-pixel snap, within tolerance), `?index=` kept.
- Tests: `RulesSearch.test.jsx` + `RulesSearch.shortcuts.test.jsx` pass; rules folder 375/375; full suite 2330/2330 (169 files). `npm run lint` clean.
- No localStorage keys changed by verification (snapshot/restore audit: 9 keys, zero drift); `public/data/` untouched.