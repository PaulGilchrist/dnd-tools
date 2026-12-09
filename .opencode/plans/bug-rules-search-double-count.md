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