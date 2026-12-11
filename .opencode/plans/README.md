# dnd-tools — Design, UX & Data-Sync Implementation Plans

These plans align **dnd-tools** with the **dnd-campaign-suite** design language, improve look-and-feel / ease-of-use, and establish a one-way data sync from campaign-suite (the authoritative source).

> Note on location: the Plan-mode harness defaults plan files to `~/.opencode/plan`. Per explicit request, these live **project-local** in `.opencode/plans/` so they travel with the repo.

---

## Decisions log (agreed)

| Topic | Decision |
|---|---|
| CSS alignment | **Port tokens + reskin Bootstrap.** Keep Bootstrap 5 for structure/JS; adopt campaign-suite's ~100-token design system as the source of truth; reskin via variables + scoped overrides. Do **not** remove Bootstrap. |
| Theme | **Carry over via URL param.** dnd-tools reads `?theme=` on load, gets its own persisted toggle, and mirrors campaign-suite's `data-theme` model. Requires a small campaign-suite change to the Rules link. |
| Data sync | **Script + explicit manifest.** One-way copy of the **24 shared files** (17 5e + 7 2024) from campaign-suite → dnd-tools. dnd-tools-only files untouched; campaign-suite-only files ignored. |
| Upstream data bugs | **Fix at source — never leave unresolved.** A confirmed data defect in a synced file is fixed in dnd-campaign-suite (the authoritative source), **committed there**, pulled down with `npm run sync-data`, and **committed in dnd-tools**. `public/data/` is still never hand-edited in dnd-tools — the fix flows only through the sync. Bug files flagged "upstream" stay OPEN until the full loop lands (fix → upstream commit → sync → dnd-tools commit); "file and mark upstream" is a routing step, not a terminal state. Precedent: `d7d41919e` (conditions-2024-exhaustion-typos, from `bug-upstream-conditions-2024-exhaustion-typos.md`). |
| UX scope | All eight improvements: Font Awesome icons, color-coded categories, command palette / global search, navbar refresh, print stylesheet, bookmarks + shareable filters, accessibility/contrast pass, loading/empty/error states. |

---

## The three plans

1. **[01-design-system-and-theme.md](./01-design-system-and-theme.md)** — port the token system, add theme state/toggle + cross-app carry-over, reskin Bootstrap to the campaign-suite palette. *Foundation — do first.*
2. **[02-data-sync.md](./02-data-sync.md)** — `scripts/sync-data.mjs` with an explicit manifest; `npm run sync-data` / `sync-data:check`. *Independent — can run in parallel.*
3. **[03-ux-improvements.md](./03-ux-improvements.md)** — the eight look-and-feel / ease-of-use improvements, sequenced by dependency on Plan 01.

## Recommended implementation order

```
Wave 0  ── 02 Data sync (independent)
Wave 1  ── 01 Design system + theme   (tokens, theme toggle, Bootstrap reskin, cross-repo hand-off)
Wave 2  ── 03 items 1 & 4  (Font Awesome + navbar refresh)   → foundational chrome
Wave 3  ── 03 items 2, 5, 8  (color-coded categories, print, loading/empty/error)
Wave 4  ── 03 items 3, 6, 7  (command palette, bookmarks/shareable filters, a11y pass)
```

Accessibility (item 7) is a cross-cutting concern — apply it throughout, not only as a final pass.

---

## Current-state summary (why this work)

- **dnd-tools**: Bootstrap 5.3 SPA; ~8 CSS tokens in `src/index.css`; `lightgreen` headers on `#232`; **system-only** light mode (no toggle); **Font Awesome not imported** (the one `fa-` icon in `MonsterCard.jsx` is broken); ~49 JSX files use Bootstrap utility classes; hardcoded colors concentrated in 5 component CSS files.
- **dnd-campaign-suite**: **no Bootstrap**; ~100 tokens in `src/index.css` (`:root` dark default + `[data-theme="light"]` + `body:not([data-theme])` system fallback); theme via `localStorage 'theme'` → `document.body.setAttribute('data-theme', …)` (values `light`/`dark`); Font Awesome 7; AA-contrast-audited; print stylesheet; component-specific tokens (spell levels, magic-item rarity/attunement/type, feat type, category filters).
- **Integration**: campaign-suite opens dnd-tools in a **new tab** via `window.open(RULES_URL)` in `src/components/sidebar/Sidebar.jsx` (`RULES_URL = https://paulgilchrist.github.io/dnd-tools/rules/general`). Separate deployments → we replicate the design language, not share a file.
- **Data**: diverged. Shared files differ in size/date; each project has files the other lacks. campaign-suite is authoritative.

---

## Standing constraints (from project rules)

- JavaScript (JSX), **not TypeScript**. ES modules.
- **No inline styles.** **No `!important`** in CSS. Component styles must be **scoped** to prevent global bleed. **Reuse existing global CSS** wherever possible.
- Font Awesome icons imported via CSS in `main.jsx`; use `<i className="fa-solid fa-...">` in JSX.
- Components/files named in **PascalCase** matching the exported function; other folders **kebab-case**; utilities **camelCase**; hooks start with `use`. Tests live beside the file they test.
- ESLint: `max-lines: 300`, `max-lines-per-function: 200` — split large features (command palette, shareable filters) across files/hooks.
- **One subagent at a time** (conserve memory). Look for and reuse existing code; avoid duplication.
- Data hooks from `dataServiceHooks.js` — no raw fetch. Register new localStorage keys in `localStorage.js`.