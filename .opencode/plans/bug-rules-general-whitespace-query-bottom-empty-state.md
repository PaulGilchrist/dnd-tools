# bug-rules-general-whitespace-query-bottom-empty-state

### Summary
On `/rules/general`, a whitespace-only search query (spaces or a tab) renders the bottom "No rules found matching …" empty state while the sticky search bar correctly stays silent — two feedback surfaces contradict each other, and the bottom state violates the lane's own documented "empty and whitespace-only queries stay silent" contract.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/rules/general` (any rule version — the empty-state logic is version-agnostic; the lane renders the single shared rules dataset, 54 sections).
2. Type a whitespace-only query into the "Search all rules..." input — a single space, three spaces, or a tab all reproduce.
3. Observe the sticky search bar: it stays silent (no "No matches" indicator, no ▲▼ counter, zero highlight marks) — correct.
4. Scroll to the bottom of the rules flow (below all 54 sections): the `.empty-search-results` block renders `No rules found matching "   "` (or `" "` / `"\t"` for the single-space/tab variants).

Control probes (same session):
- A genuine zero-match query (`zzqxnotarule`) renders BOTH the sticky-bar "No matches" indicator AND the bottom `No rules found matching "zzqxnotarule"` — the bottom state on a real zero-match query is by design.
- A cleared (empty) query renders NEITHER — correct.
- The whitespace-only case is the inconsistency: the bar treats it as "no query expressed" (silent) while the bottom state treats it as "a query that matched nothing" (blame message).

### Expected behavior
A whitespace-only query stays silent lane-wide, per the contract documented in `RulesSearch.jsx`'s own comment (lines 199–203: "gated on the TRIMMED query: empty and whitespace-only queries stay silent") and locked for the bar in `RulesSearch.test.jsx:369` ("is absent for a whitespace-only query" — "Whitespace trims to no matches — but expresses no query"). No "No rules found matching" empty state should render for an input that expresses no query.

### Actual behavior
The bottom empty state renders for whitespace-only queries:
- 3 spaces → `.empty-search-results` textContent `No rules found matching "   "`
- 1 space → `No rules found matching " "`
- tab → `No rules found matching "\t"` (a literal tab between the quotes)

while `.rules-search-no-matches` and `.match-count-display` are both absent and `mark.search-highlight` count is 0 — i.e. the sticky bar says "nothing to search" and the bottom of the page simultaneously says "no rules match your query" with a visually empty query string. No console errors involved (pure render-logic inconsistency).

### Likely location
Confident (source-read, not guessed): `src/components/rules/RulesSearch.jsx:226` — the bottom empty-state gate is `{matches.length === 0 && searchText && (…)}`, an UNTRIMMED truthiness check, while the sibling sticky-bar gate added later at line 204 uses `searchText.trim() !== ''`. `findRuleMatches` trims internally (`ruleSearchUtils.js:77`), so whitespace-only → `matches.length === 0` → the untrimmed gate fires. History explains the split: the bottom state came with the original full-text-search implementation (`44df30f`), and the trim-gated sticky-bar indicator was added later (`af9c6b8`, the 2026-12-10 zero-match-feedback improvement) without retro-fitting the trim gate to the older bottom state — a partial-fix residual. No test covers `.empty-search-results` at all (grep: zero references in `src/components/rules/*.test.jsx`), which is why the gap went unnoticed; `RulesSearch.test.jsx:369`'s whitespace test asserts only the bar elements.

### Suggested fix
Gate the bottom state on the trimmed query, mirroring line 204 — e.g. hoist `const trimmedSearch = searchText.trim()` in the component and use `{matches.length === 0 && trimmedSearch !== '' && (…)}` for BOTH gates (one trimmed source of truth). Add a test alongside `RulesSearch.test.jsx:369` asserting `.empty-search-results` is null for a whitespace-only query (and, for parity, that it still renders for a genuine zero-match query).

### Severity
Minor UX issue — no data-integrity risk and search itself works, but the lane renders a false blame message ("No rules found matching …") for an input that expresses no query, directly contradicting the surface's own documented contract, and the missing test coverage let the inconsistency ship. One-line fix.