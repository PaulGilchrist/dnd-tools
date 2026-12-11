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

## Resolution

**FIXED 2026-12-11.** Root cause confirmed exactly as the bug file's "Likely location" guessed (source-read diagnosis was accurate, not stale): `RulesSearch.jsx`'s bottom empty-state gate used the RAW query's truthiness (`{matches.length === 0 && searchText && …}`) while the sticky-bar indicator's later-added gate used `searchText.trim() !== ''`; `findRuleMatches` trims internally (`ruleSearchUtils.js:77-78`), so a whitespace-only query yields `matches.length === 0` and the untrimmed gate fired the blame message while the bar stayed silent. Not a data issue — `public/data/` untouched (`git status --porcelain public/data/` empty).

Version-agnostic claim VERIFIED: a single `RulesSearch` component serves both rule versions (`Rules.jsx` passes `ruleVersion` through; `flattenRules` filters per version), and `.empty-search-results` exists nowhere else in `src/` — one fix covers 5e and 2024; no sibling adapter needed the same change.

**Fix** (mirrors the established trim-gate pattern at the sibling sticky-bar indicator — no new architecture): hoisted `const trimmedSearch = searchText.trim()` in `RulesSearch.jsx` as one trimmed source of truth and gated BOTH feedback surfaces on it — sticky bar `{trimmedSearch !== '' && matches.length === 0 && …}` (semantically identical to its previous inline `.trim()`) and bottom state `{matches.length === 0 && trimmedSearch !== '' && …}` with a comment documenting the lane-wide silence contract. The bottom state's quoted display text remains the raw `searchText` (pre-existing behavior, out of scope).

**Files changed:**
- `src/components/rules/RulesSearch.jsx` — hoisted `trimmedSearch`, both gates keyed on it, bottom-gate comment added.
- `src/components/rules/RulesSearch.test.jsx` — new `describe('bottom empty state (.empty-search-results)')` block (3 tests) locking: `.empty-search-results` absent for whitespace-only queries (spaces AND tab, bar indicator also absent — lane-wide silence), absent for an empty query, and still rendered for a genuine zero-match query (`zzqxnotarule`) alongside the bar indicator. Added to the existing file per convention (the bug file's referenced line-369 whitespace test lives there; a second test file for the same component was not needed).

**Verification:**
- Live repro PRE-fix (isolated `qa-wsfix` partition tab, `http://localhost:5173/dnd-tools/rules/general`, 54 sections): 3 spaces → `.empty-search-results` = `No rules found matching "   "`; 1 space → `" "`; tab → `"\t"`; all with `.rules-search-no-matches` null, `.match-count-display` null, 0 marks. Controls: `zzqxnotarule` → BOTH surfaces; cleared → NEITHER; `saving throw` → "1 / 21" + 93 marks.
- Live re-run POST-fix (full reload of the same tab): 3 spaces / tab / 1 space → ALL surfaces silent lane-wide (`.empty-search-results` null, `.rules-search-no-matches` null, 0 marks); cleared → NEITHER; `zzqxnotarule` → BOTH `No rules found matching "zzqxnotarule"` and sticky-bar `No matches`; `saving throw` → "1 / 21" + 93 marks (adjacent behavior intact). Zero console errors (0 errors, 0 warnings).
- Cleanup: no localStorage keys were manually created or changed (the isolated partition's only key was the app's mount-write `theme`; tab closed = exact partition discard; persistent profile untouched).
- Tests: `npx vitest run src/components/rules/RulesSearch.test.jsx` → 24/24 passed (21 existing + 3 new); `npx vitest run src/components/rules/` → 439/439 passed (no unrelated failures); `npm run lint` → zero errors, zero warnings.