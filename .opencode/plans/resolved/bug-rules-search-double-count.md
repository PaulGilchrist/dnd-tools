# Bug: Rules general search double-counts items that match by both name and description

### Summary
`/rules/general` search pushes one match entry per flattened item for a NAME hit AND another for a DESCRIPTION hit, with no dedupe — an item whose name and description both contain the query is counted twice, inflating the "X / N" counter and producing duplicate ▲▼ navigation stops on the same element.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/rules/general`.
2. Type `burrow` into the "Search all rules..." box.
3. Observe the match counter: **"1 / 2"** — but there is only ONE matching section ("Burrow Speed", `#burrow-speed`; its name contains "burrow" and its description contains it too).
4. Click ▼ (next match): stop 1 lands on `#burrow-speed`. Click ▼ again: counter shows "2 / 2" and the view lands on the SAME element (`#burrow-speed` at top≈128px in both stops — verified via `getBoundingClientRect`). The second "match" is a phantom.
5. Contrast: `speed` shows "1 / 13" and steps through distinct elements normally — the bug only manifests when name+description both hit on one item.

### Expected behavior
One match per rule/subsection item; counter reflects distinct items; ▲▼ visits each matched section once.

### Actual behavior
Same item counted twice; navigation wraps through a duplicate stop.

### Likely location
Confident: `src/components/rules/RulesSearch.jsx` lines 48–70 — two independent `if` blocks each `allMatches.push({ index: idx, … })` for the same `idx` (name check, then description check). Related dead code in the same block: line 67 sets `matchText: item.desc`, but flattened items have `description`, not `desc` — the field is always `undefined` (harmless today only because nothing renders `matchText`).

### Suggested fix
Push a single match per item, e.g. collect `nameHit`/`descHit` booleans and push once if either is true (keep `matchText` = name when the name hit, else a snippet). Add a unit test in `ruleSearchUtils`/`RulesSearch` territory for the name+desc overlap case.

### Severity
Minor UX issue — counter inflation and a wasted navigation stop; no data impact, but it makes the match count untrustworthy (users see "2 matches" for one section).

## Resolution

**Confirmed as described — app-side, not data.** The `burrow-speed` subsection legitimately contains "Burrow" in both its name and description (one item, correct data); the defect was the counting logic pushing one match per hit instead of one per item.

**Root cause (matches the original guess):** `RulesSearch.jsx` had two independent `if` blocks (name check, description check) each pushing a separate entry for the same flattened item index. Also removed the dead `matchText: item.desc` (field doesn't exist on flattened items — always `undefined`).

**Files changed:**
- `src/components/rules/ruleSearchUtils.js` — new exported pure function `findRuleMatches(flatRules, searchText)`: collects `nameHit`/`descHit` booleans and pushes **one** match per item; `matchText` = name when the name hits, else a tag-stripped description snippet around the match (`buildMatchSnippet`, internal helper).
- `src/components/rules/RulesSearch.jsx` — the match-finding `useEffect` now delegates to `findRuleMatches` (replaces the inline double-push block). Deep-link scroll / `scrollToRuleElement` / ▲▼ nav untouched.
- `src/components/rules/ruleSearchUtils.test.js` — 7 new `findRuleMatches` tests incl. the exact name+desc overlap case (one match, `ruleIndex: 'burrow-speed'`), HTML stripping across tag boundaries, snippet `matchText`, empty/no-match, case-insensitivity.
- `src/components/rules/RulesSearch.test.jsx` — 2 new component tests: counter shows "1 / 1" for a name+desc overlap item, and ▼ never visits a phantom stop. Added a `flying-movement` mock rule (name AND desc contain "fly") to the shared fixture; existing 5 tests unaffected.

Dual-ruleset: `RulesSearch.jsx` is the single search implementation for both 5e and 2024 (version filtering happens in `flattenRules`); no sibling module needed the same fix (grep: `flattenRules` used only here).

**Verification:**
- Playwright (live, before): `burrow` → counter "1 / 2", only `#burrow-speed` highlighted; ▼ twice landed on the same element (phantom stop). After: counter **"1 / 1"**, ▼ stays on the single stop with `#burrow-speed` clearing the sticky header.
- Contrast query cross-check: `speed` now "1 / 12" (was "1 / 13") — the data has exactly 12 distinct items containing "speed", with `Burrow Speed` the single name+desc overlap, so the old 13 = 12 + 1 phantom. Confirmed by scanning `public/data/rules.json` (5e flatten): 12 distinct hits, 1 overlap.
- Adjacent behavior intact: ▲▼ steps through distinct elements (`speed` → "2 / 12" on next stop), deep link `?index=burrow-speed` cold-load scrolls with target clearing the sticky header.
- Tests: `npx vitest run src/components/rules/` → 39 files / 300 tests passed. `npm run lint` → zero errors, zero warnings.
- `git status --porcelain public/data/` → clean; no localStorage keys created or changed during verification (search text is component state, not persisted).

## Summary

Fix `/rules/general` search double-counting: match finding moved to a new `findRuleMatches` util that pushes one match per rule/subsection item (name+desc overlap counts once), replacing two independent push blocks that also carried dead `matchText: item.desc` code. `burrow` now shows "1 / 1" (was "1 / 2") with a single ▲▼ stop; `speed` shows "1 / 12" (the old 13 included one phantom). Locked by 9 new tests in `ruleSearchUtils.test.js` + `RulesSearch.test.jsx`.