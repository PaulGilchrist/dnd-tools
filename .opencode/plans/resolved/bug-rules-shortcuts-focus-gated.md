# Bug: Rules general keyboard shortcuts (↑↓ / Alt+J/K / Escape) are dead while the search box is focused — and Alt+J/K types stray characters

### Summary
The match-navigation shortcuts on `/rules/general` only fire when the search input is NOT focused, but the input is `autoFocus`ed and is where the user naturally is after typing a query — so ↑↓/Alt+J/K/Escape never work in the primary flow. Worse, pressing Alt+J or Alt+K while focused inserts the literal character "j"/"k" into the search query, corrupting it. The nav buttons' own tooltips ("Alt+Up"/"Alt+Down") don't match the implemented keys either.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/rules/general`. The search input is auto-focused (cursor in box on load).
2. Type `dragon` — matches appear with a "1 / N" counter and ▲▼ buttons.
3. Press **ArrowDown** (or **Alt+J**): nothing happens — no match navigation. Verified: counter stays "1 / N", scrollY unchanged.
4. Press **Alt+J** while focused: the query becomes `dragonj` — the keystroke falls through and types a character (observed `searchValue: "j"` appended after a clean focus test). Same for Alt+K.
5. Press **Escape** while focused: query is NOT cleared (observed value stays `dragon`, focus retained). Escape only clears after clicking outside the input first (verified: blur → Escape → value `""`).
6. Hover the ▲/▼ buttons: tooltips claim "Previous match (Alt+Up)" / "Next match (Alt+Down)" — neither Alt+Up nor Alt+Down is implemented (code handles ArrowUp/ArrowDown or Alt+j/Alt+k).

### Expected behavior
Search-page shortcuts work in the search-page context: ↑↓ (or Alt+J/K) step through matches even while the input is focused (the input is a single-line field — arrow keys don't conflict with multiline editing), Escape clears/blurs, and tooltips name the real keys.

### Actual behavior
All three shortcuts are inert while focused; Alt+J/K actively corrupt the query; tooltips are wrong.

### Likely location
Confident: `src/components/rules/RulesSearch.jsx` — the keydown handler at lines 122–147 early-returns whenever `document.activeElement` is an INPUT/TEXTAREA/SELECT (lines 125–129), and the input (line 162–169) has `autoFocus`. Tooltip strings at lines 183 and 193.

### Suggested fix
Allow navigation keys while the input is focused (guard only against conflicting keys, e.g. let ArrowDown/ArrowUp/Alt+J/Alt+K/Escape through and `preventDefault` them); for a single-line input, ArrowUp/Down have no native meaning worth preserving. Fix the two `title` attributes to match the real bindings. Keep Escape-while-focused as "clear query" (and optionally blur).

### Severity
Minor UX issue bordering on broken feature — the documented shortcut layer (and the buttons' advertised keys) is unusable in its only natural context, and the fallback keystrokes silently corrupt the user's query.

## Resolution

**FIXED — 2026-12-09.**

### What was actually wrong

The "Likely location" was correct (line numbers had drifted after the same-day deep-link/dedupe fixes: the handler now lives at lines 106–140 of `src/components/rules/RulesSearch.jsx`):

1. **Focus-gating**: the window `keydown` handler early-returned whenever `document.activeElement` was any INPUT/TEXTAREA/SELECT. The search input is `autoFocus`ed and is where the user naturally is, so ↑↓/Alt+J/K/Escape never fired in the primary flow, and the un-preventDefault-ed keystrokes leaked into the input (Alt+J typed a stray character).
2. **Tooltips**: `title="Previous match (Alt+Up)"` / `"Next match (Alt+Down)"` advertised keys that were never implemented (real bindings: ArrowUp/ArrowDown and Alt+K/Alt+J).
3. **Extra finding (macOS)**: on macOS Option+J delivers `e.key === '∆'` (dead-key composition), not `'j'` — so `e.altKey && e.key === 'j'` never matched there even when unfocused. Alt+J/K were effectively broken cross-platform, not just while focused.

### Fix

`src/components/rules/RulesSearch.jsx` (single consumer `Rules.jsx` serves both rule versions — no 2024 sibling needed the fix):

- Replaced the blanket "any focused field → return" guard with a target-scoped guard: the handler now ignores keydowns whose `e.target` is a field **other than** the rules search input (so the command-palette input and any future fields keep their keys), and handles ArrowDown/ArrowUp/Alt+J/Alt+K/Escape — with `preventDefault` — when the target is the search input (via a new `inputRef`) or nothing at all. Mirrors the CommandPalette pattern (handle keys at the source, `preventDefault` the consumed ones) while keeping the window listener that made the unfocused case work.
- Alt+J/K now also match `e.code === 'KeyJ'/'KeyK'` (layout-independent), so the shortcut works on macOS too and `preventDefault` suppresses the stray-character insertion.
- Escape while focused: clears the query and blurs the input (unchanged semantics when unfocused).
- Tooltips corrected to `"Previous match (ArrowUp / Alt+K)"` / `"Next match (ArrowDown / Alt+J)"`.

No data changes, no new localStorage keys (this lane persists nothing), no CSS changes.

### Files changed

- `src/components/rules/RulesSearch.jsx` (fix + tooltip strings)
- `src/components/rules/RulesSearch.shortcuts.test.jsx` (new — 10 regression tests)

### Verification

- **Live repro re-run** (Playwright, `http://localhost:5173/dnd-tools/rules/general`, input auto-focused confirmed): type `dragon` → "1 / 5"; **ArrowDown** → "2 / 5" + scrollY 0→12323; **Alt+J** → "3 / 5" + scrollY 19237, query still exactly `dragon` (no stray char); **Alt+K** → back to "2 / 5"; **Escape** → value `""`, focus moved to BODY. All previously inert.
- **Adjacent sanity**: ▲▼ buttons still step (5→4→5 with scroll), ArrowUp wraps to "5 / 5", 9 `mark.search-highlight` nodes render, live search "grapple" → "1 / 1", deep link `?index=special-types-of-movement` lands at rect.top 143 (below the sticky bar's bottom 129 — the sticky-aware landing from the prior fix intact).
- **Tests**: `RulesSearch.shortcuts.test.jsx` 10/10 pass; full `src/components/rules/` folder 310/310 pass; `npm run lint` zero errors/warnings.
- localStorage untouched by verification (this lane writes none); `git status --porcelain public/data/` clean.