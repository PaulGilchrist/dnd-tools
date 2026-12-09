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