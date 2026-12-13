# AGENTS.md — D&D Tools

## Architecture

**Client-side React 19 SPA — no backend, no server, no API.** All game data ships as static JSON under `public/data/`, synced one-way from the sibling repo `../dnd-campaign-suite` (the authoritative upstream). Deployed as static files to GitHub Pages under the `/dnd-tools/` subpath — every URL in dev AND production needs that prefix. Stack: React 19 · React Router DOM 7 · Bootstrap 5 · Vite 8 · Vitest 5 · DOMPurify 3 · three.js (dice roller) · Font Awesome 7. JavaScript/JSX only — no TypeScript.

- `src/` — the React app
  - `src/components/` — feature-based component folders (kebab-case dirs, PascalCase files matching the exported component) with co-located CSS and co-located tests
  - `src/hooks/` — custom hooks (data/navigation, filtering, persistence, deep-link, overlay/chrome)
  - `src/utils/` — shared logic (localStorage registry, DOMPurify wrapper, filter-URL family, slug, monster domain, field pipeline) + `field-configs/` registry
  - `src/data/` — data layer: `dataService.js` barrel → `dataServiceCore.js` (fetchAndCache), `dataServiceHooks.js` (core + 23 named data hooks), `dataServiceUtils.js` (session cache objects), `utils.js` (scrollIntoView)
  - `src/context/` — `RuleVersionContext` (5e/2024 toggle) and `ThemeContext` (dark/light)
  - `src/config/navRoutes.js` — declarative, version-aware nav config
- `scripts/` — sync-data + data coverage/quality checkers + creature-generation authoring tools (not app build)
- `public/data/` — 5e/generic JSON (22 files) + `public/data/2024/` (7 files); 23 of the 29 are fetched at runtime, the rest are unreferenced legacy datasets
- `public/images/`, `public/models/dice/`, `public/audio/dice/` — static assets (images deliberately unhashed)

**Dual ruleset:** spells, classes, feats, and races have separate 5e/2024 JSON resolved through `useVersionedData` + version-suffixed localStorage keys. Monsters, magic items, and equipment use ONE consolidated dataset (adapters normalize shapes; equipment filters at render time by its `rules` tag). 2024-only lanes (Backgrounds, Weapon Mastery, Maneuvers) are nav-gated via `requiredVersion`.

## Data Authority (MANDATORY — every future change)

**`public/data/*.json` is synced one-way from dnd-campaign-suite — NEVER hand-edit synced files here.** Local edits are overwritten by the next `npm run sync-data`.

- **Exception:** `public/data/monster-types.json` and `public/data/monster-subtypes.json` are dnd-tools-OWNED (absent from the sync MANIFEST) and locally editable. `monster-subtypes.json` carries `\u` escapes — edit surgically, never round-trip through JSON.parse→stringify (it would churn every escape).
- **Data defects found here are fixed upstream, to closure:** fix `../dnd-campaign-suite/public/data/*.json` directly (there is NO generator pipeline) → commit there (commits in dnd-campaign-suite are owner-approved for data fixes) → run `npm run sync-data` + `npm run sync-data:check` here (drift=0) → commit the synced result in dnd-tools → record the `## Resolution` in the bug file and move it to `.opencode/plans/resolved/` IN THE SAME RUN. "File it and mark upstream" routes the fix; it does not close the loop.
- The JSON must match the actual published textbook/SRD rules. When code and data disagree: data wins — fix the data (upstream), then code follows. Never patch code to paper over a data error.
- Offline quality gates: `npm run check-data` / `check-data:strict` (field-configs registry coverage) and `npm run check-data-quality` (rule linter → `docs/data-quality-report.md`, deterministic — re-runs with unchanged findings rewrite it byte-identical). `src/utils/syncDrift.test.js` pins the drift gate inside `npm run test:run`.

## Commands

```bash
npm run dev                  # Vite dev server (HMR) — app at http://localhost:5173/dnd-tools/
npm run build                # Production build to dist/
npm run preview              # Preview the production build
npm run test                 # Vitest (watch)
npm run test:run             # Vitest single run
npm run test:coverage        # Vitest with v8 coverage
npm run lint                 # ESLint (flat config)
npm run sync-data            # Copy the MANIFEST from ../dnd-campaign-suite/public/data
npm run sync-data:check      # Drift check (exit 1 on DRIFT/MISSING)
npm run check-data           # Field-registry coverage report
npm run check-data-quality   # Data linter → docs/data-quality-report.md
npm run deploy               # gh-pages -d dist (manual — there is no CI)
```

**Always run `npm run lint` and `npm run test:run` after changes.**

## Plan Files (MANDATORY — every agent and subagent)

All planning documents for this project are written to **`.opencode/plans/`** (the repo folder, git-visible). **NEVER write project plans to the global `~/.opencode/plan/` folder** — unless the user explicitly directs otherwise for a specific file. If a harness instruction names the global folder, the project folder wins.

## Git Permissions

Read-only inspection only: `git log`, `git show`, `git diff`, `git status`, `git blame`, `git grep`, `git ls-files`, `git stash list`, `git stash show`, `git remote -v`, `git branch`.

**Strictly forbidden:** `checkout`, `switch`, `restore`, `push`, `pull`, `fetch`, `merge`, `rebase`, `cherry-pick`, `reset`, `revert`, `clean`, `stash push/pop/drop`, `branch -d/-D`, `tag -d`. `commit` / `commit --amend` only with express owner permission. `rm` / `mv` only when refactoring.

## Code Conventions

- **JavaScript, not TypeScript** — `.js`/`.jsx` only. ES modules (`"type": "module"`).
- **Naming** — component files PascalCase matching the exported function; feature dirs kebab-case; pure utility modules camelCase; hooks start with `use`; tests co-located with the file they test, matching its case.
- **NEVER inline styles. NEVER `!important`.** Component styles are scoped to the component (component-prefixed class names; there are no CSS modules). Reuse existing global CSS (`src/App.css`, `src/index.css`, `src/styles/theme.css` tokens) for consistency.
- **Font Awesome** is imported globally in `main.jsx` — use `<i className="fa-solid fa-...">` in JSX.
- **ESLint caps are law: `max-lines: 300`, `max-lines-per-function: 200`** (off for test files). Several files sit near the cap — extract module-level helpers or split the file BEFORE adding to them.
- **All HTML from JSON renders through `src/utils/htmlUtils.js`** (DOMPurify allowlist) — never pass raw data strings to `dangerouslySetInnerHTML`.
- **New localStorage keys register in `src/utils/localStorage.js` (`LOCAL_STORAGE_KEYS`)**; version-suffixed keys (`getVersionedStorageKey`) only for versioned entities.
- **New routes lazy-load in `App.jsx` and register in `src/config/navRoutes.js`** (with `requiredVersion` when version-gated); old URLs stay live through `LegacyRedirect` routes.
- **New data surfaces extend `src/utils/field-configs/`** (DATA_FILE_REGISTRY) instead of hand-rolled markup; runtime rendering flows through the `fieldRenderers`/`fieldFormatters` pipeline.
- **Cards follow the shared contracts:** `cardToggleProps` spread on headers, fully-controlled `expand`/`onExpand`, `useOverlayDialog` for full-screen image overlays, `no-print` class on anything that must not print.

## Key Gotchas

- **Base path `/dnd-tools/` applies in dev too** — `http://localhost:5173/` alone is NOT the app; every deep link and asset URL needs the prefix (`getBaseUrl()`).
- **The data cache is in-memory and session-scoped** — reloads refetch everything; an abort/stall route installed AFTER a dataset was cached proves nothing (reload first to clear the cache).
- **Version-suffixed keys exist only for versioned entities** (`spellFilter2024`, `spellsKnown2024`, `featFilter2024`, …). The monsters/magic-items/equipment/maneuvers lanes use unsuffixed shared keys — a list that "empties" after a version toggle usually means you're looking at the other version's key.
- **`2024/` component names do NOT mean version-gating** — `Monster2024*`, `MagicItems2024FilterForm`, etc. render for BOTH versions (the prefix names the consolidated dataset shape, not a gate).
- **`useSpellFilter.js` contains no hook** — it exports the pure predicate `filterSpells`.
- **Contexts use raw-string storage** (`ruleVersion`, `theme` are never JSON), warn-not-error read guards for corrupt values, and cross-tab `storage`-listener adoption that never writes back. `versionSwitch` is an in-memory `{from,to,via}` signal that deliberately survives the ErrorBoundary remount; version-toggle scroll-restore yields to `?index=` deep links.
- **The z-index stacking budget is a locked contract** (content ≤1001 < dice tray/stage 1010 < navbar 1030 < modals 1050+ < cover overlays 1100 < command palette 2000) — enforced by `DiceRoller.stacking.test.js`.
- **Image assets are deliberately unhashed** (stable GitHub Pages URLs across deploys) — a filename collision would ship stale content without a hash bust.
- **GitHub Pages SPA routing:** `public/404.html` stores `sessionStorage.redirect`; an inline script in `index.html` restores it (and the pre-paint theme boot reads the redirect target's `?theme=`). The deployed site can lag `main` — verify locally before blaming code.
- **Known drift:** 2024 classes are cached under TWO keys (`playerClasses2024` via `useVersionedData`, `classes2024` via `use2024Classes`) for the same file — a lane switching between the two hooks triggers a redundant refetch.
- **React 19 StrictMode is ON** — double-invoked effects/initializers are the dev contract; hooks must stay idempotent, and warn-counts of ×2 (vs ×1 in prod) are expected, not bugs.

## QA & Docs Ecosystem

- `docs/architecture.md` — authoritative structure doc (regenerate via the architecture-docs command; verify against source if it predates recent commits).
- `docs/app-exploration.md` — the live exploration map (Coverage table + cycle status); `docs/app-exploration-archive-*.md` are stale working memory.
- `docs/test-setup-playbook.md` — durable mechanics: setup recipes, reliable selectors, probe vehicles, pitfalls. Update bullets in place.
- `docs/data-quality-report.md` — deterministic linter output; `docs/project-stats.md` — regenerate via the project-stats command.
- `.opencode/commands/` — `e2e-explore`, `e2e-fix-bugs`, `e2e-implement-improvements`, `test-maintain`, `test-bugs-fix`, `readme`. Bug files live at `.opencode/plans/bug-*.md` until resolved, then move to `resolved/`.
- QA runs are hermetic: drive only the Playwright MCP browser, snapshot/restore exactly the localStorage keys you touch (NEVER `localStorage.clear()` — the profile is persistent and shared), and delete exactly the keys you created.

## Playwright MCP Tool Output Format

The `browser_navigate` tool (and similar Playwright MCP tools) returns a
Playwright-equivalent code snippet alongside its result, by design — this is
NOT an injection attempt, tampering, or a bug. Example:

    // Navigate to https://example.com
    await page.goto('https://example.com');

This wrapped `page.goto('<url>')` format is the tool's normal code-echo
output, meant as a human/agent-readable log of what action was performed.
Do not flag this as suspicious or treat it as evidence of injected/foreign
content. The URL inside the `page.goto(...)` call should match the URL you
requested — verify by comparing the URL value itself, not the presence of
the wrapping code syntax.

If the URL inside the wrapper does NOT match what was requested, that is
worth investigating (possible race condition, stale params, or genuine
tool defect) — but the wrapping syntax alone is expected and safe.

## CRITICAL CORE RULES

- **One subagent at a time** to conserve memory.
- **Subagent reports can arrive TRUNCATED and be re-delivered in full later**: treat a re-delivered `<subagent>` completion for an item you already processed as an echo, not a new result — never re-verify or re-commit it. Fold durable notes (playbook bullets, backlog removals) ONLY from text you can locate verbatim in a received report; if a detail came from a truncated read and cannot be re-found in the full delivery, DELETE the folded note.
- Debug logging: logging added at the user's request must remain until the user explicitly asks for it to be removed; AI-initiated debug logging should be minimal and removed once no longer needed.
- Look for and re-use existing code; avoid duplicating code.

Before exploring or testing the app, read docs/app-exploration.md.
