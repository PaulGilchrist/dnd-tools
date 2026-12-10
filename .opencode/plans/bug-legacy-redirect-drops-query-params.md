# bug: legacy /2024/* redirect routes silently drop query params

### Summary
All legacy redirect routes in `src/App.jsx` use static `<Navigate to="…">` strings, so query parameters are silently discarded — deep-link bookmarks such as `/dnd-tools/2024/spells?index=fireball` land on the unified lane with no target expanded, defeating the purpose of the redirect.

### Steps to reproduce
1. Dev server running (or production), rule version anything (redirects are version-agnostic).
2. Navigate directly to `http://localhost:5173/dnd-tools/2024/rules/races?index=HALF-ELF`.
3. Observe the landing URL and list state.
4. CONTROL: navigate to `http://localhost:5173/dnd-tools/rules/races?index=HALF-ELF` (same target, no legacy prefix).

### Expected behavior
The redirect forwards the query string: land on `/dnd-tools/rules/races?index=HALF-ELF` with the Half-Elf card expanded and scrolled to the 61px navbar offset — the direct-load behavior verified live 2026-12-10 (fix `bc3084b`).

### Actual behavior
Lands on `/dnd-tools/rules/races` with NO `?index`, no card expanded, no notice. Same silent drop on:
- `/2024/spells?index=fireball` → `/dnd-tools/spells` (394 cards, no active card)
- `/2024/monsters/search?index=tarrasque` → `/dnd-tools/monsters/search` (no expansion, no DeepLinkHiddenNotice)
- `/2024/rules/classes?index=bard` → `/dnd-tools/rules/classes` (classes-lane `?index` support unverified, but the param is dropped regardless)
- `/2024/backgrounds?index=charlatan` → `/dnd-tools/2024/rules/backgrounds` (same-page redirect also drops it)

Zero console errors — the param is discarded by React Router's `Navigate` before any lane code runs.

### Likely location
CONFIDENT: `src/App.jsx` redirect routes (lines 84–93: `/2024/spells`, `/2024/monsters/search`, `/2024/monsters/lore`, `/2024/magic-items`, `/2024/rules/classes`, `/2024/classes`, `/2024/rules/races`, `/2024/races`, `/2024/rules/feats`, `/2024/feats`) render `<Navigate to="/…" replace />` with a STATIC string target. React Router's `Navigate` does not auto-forward the incoming `location.search`. The root `/` → `/spells` redirect (line 60) and the `/2024/{backgrounds,weapon-mastery,maneuvers}` → `/2024/rules/*` redirects (lines 77–81) share the same pattern.

### Suggested fix
Add a tiny `LegacyRedirect({ to })` component that reads `useLocation()` and renders `<Navigate to={{ pathname: to, search: location.search }} replace />`, then use it for every redirect route in `App.jsx`. (A static `to` object cannot read the current location, so a component is required.)

### Severity
Minor UX issue — legacy deep-link bookmarks (exactly the audience the redirects exist for) silently lose their target with no feedback. No data-integrity risk, no crash; the unified URLs themselves work.