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

## Resolution

**FIXED 2026-12-10.** The original diagnosis was confirmed exactly: all 16 redirect routes in `src/App.jsx` used static `<Navigate to="…">` strings, and React Router does not forward the incoming `location.search`.

### Repro (pre-fix, live)
- `/dnd-tools/2024/rules/races?index=HALF-ELF` (under 5e) landed on `/dnd-tools/rules/races` — `location.search === ''`, no `.card.active`, `scrollY: 0`, zero console errors.
- CONTROL direct load `/dnd-tools/rules/races?index=HALF-ELF` (under 5e): `half-elf` card expanded at `rect.top === 61`, `scrollY: 480`.
- Repro note: the first control attempt ran under the persisted `ruleVersion='2024'`, where Half-Elf (5e-only) is the known cross-version silent no-op — the version had to be set to `5e` for the Expected behavior to be observable. Redirects themselves are version-agnostic (query dropped under both).

### What changed
- **New `src/components/common/LegacyRedirect.jsx`** — `LegacyRedirect({ to })` reads `useLocation()` and renders `<Navigate to={{ pathname: to, search: location.search }} replace />` (the bug file's suggested component; placed in `components/common/` per the repo's PascalCase/colocated-test convention, documented in a JSDoc block like `NotFound.jsx`).
- **`src/App.jsx`** — all 16 static `<Navigate>` routes replaced with `<LegacyRedirect to="…">`: the root `/` → `/spells`, the three `/2024/{backgrounds,weapon-mastery,maneuvers}` same-page normalizations, and the ten `/2024/*` → unified-lane redirects. `Navigate` import removed.
- **Dual-ruleset**: no sibling fix needed — the redirect routes exist once in `App.jsx` and are version-agnostic; destination lanes handle version gating themselves.
- **New regression test `src/components/common/LegacyRedirect.test.jsx`** (5 tests, `NotFound.test.jsx` MemoryRouter+Routes pattern with a location/navigation-type probe): query-string forwarding, multi-param forwarding, clean no-query redirect, same-page normalization family, and `replace` semantics (`useNavigationType() === 'REPLACE'`). Negative-verified: reverting the component to a static `<Navigate to={to} replace />` fails the 3 query-preserving tests.

### Verification
- Live (Playwright, 5e active): `/dnd-tools/2024/rules/races?index=HALF-ELF` → lands on `/dnd-tools/rules/races?index=HALF-ELF` with `half-elf` expanded at `rect.top === 61`, `scrollY: 480` — identical to the direct-load control. `/2024/spells?index=fireball` → `/spells?index=fireball`, `fireball` expanded, settled at top 61 after the long smooth scroll. `/2024/backgrounds?index=charlatan` → `/2024/rules/backgrounds?index=charlatan`. Sanity: root `/dnd-tools/` → `/spells` (341 cards) and `/locations` (10 cards) unaffected; zero console errors/warnings.
- Tests: `npx vitest run src/components/common/LegacyRedirect.test.jsx` — 5/5 pass. `npx vitest run src/components/common/` — 556/556 pass. `npm run lint` — zero errors, zero warnings.
- `git status --porcelain public/data/` — clean. localStorage restored exactly (only `ruleVersion` changed during probing, restored to `'2024'`; the probe-created `racesFilter` key removed).