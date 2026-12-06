# Plan 01 — Design System & Theme Alignment

**Goal:** Make dnd-tools' look match dnd-campaign-suite by porting its token system and theme model, reskinning the Bootstrap-based UI to that palette, and adding a theme toggle plus cross-app theme carry-over.

**Decision:** *Port tokens + reskin Bootstrap* (keep Bootstrap 5). *Theme carry-over via URL param* + own toggle.

---

## Current state

- `src/index.css` defines ~8 tokens (`--background-color-main/body/header/header-inner/header-expanded`, `--color-main/body/header/header-inner/header-expanded`, `--nav-padding-top`) and a bare `@media (prefers-color-scheme: light)` override. Headers are `lightgreen` on `#232`.
- `src/App.css` styles cards/headers/forms against those tokens; uses `--background-color-header-expanded` / `--color-header-expanded` (which campaign-suite does **not** define).
- `src/main.jsx` imports `bootstrap/dist/css/bootstrap.css` + `bootstrap.bundle.min.js` + `./index.css`. `src/index.css` also `@import`s bootstrap (redundant double-import).
- No theme toggle, no `data-theme`, no theme persistence.
- Font is set on `body` (Inter, 14px); campaign-suite sets it on `:root`.

**Campaign-suite reference** (`dnd-campaign-suite/src/index.css`):
- `:root` = dark defaults (~100 tokens: backgrounds, text, borders, accents, component-specific, shadows). `--color-header: #48A948`, `--background-color-header: #0c481a` (the later definition wins over the earlier `#232`).
- `[data-theme="light"]` = explicit light theme (AA-audited; two-token law for band vs page-surface heading ink).
- `@media (prefers-color-scheme: light) { body:not([data-theme]) { … } }` = system-light fallback only until an explicit choice.
- Theme state lives in `App.jsx`: `useState` from `localStorage.getItem('theme')` (default `'dark'`), `toggleTheme()` persists, `useEffect` does `document.body.setAttribute('data-theme', theme)`.

---

## Work

### Phase 1A — Port the token system
- [ ] Create `src/styles/theme.css` containing campaign-suite's three token blocks, copied verbatim from `dnd-campaign-suite/src/index.css`:
  - `:root { … }` (dark defaults)
  - `[data-theme="light"] { … }`
  - `@media (prefers-color-scheme: light) { body:not([data-theme]) { … } body:not([data-theme]) a:hover {…} body:not([data-theme]) button {…} }`
- [ ] Keep dnd-tools-specific tokens that campaign-suite lacks:
  - `--nav-padding-top: 61px` (fixed navbar offset).
  - Decide for `--background-color-header-expanded` / `--color-header-expanded` (used by `App.css` card hover): either **alias** them to campaign-suite values (`--background-color-card-hover` / `--color-hover`) or keep as dnd-tools additions. **Recommend alias** to reduce token sprawl — confirm with owner.
- [ ] Move the generic element rules we want to match (body, `h1`–`h6`, `b`, `.clickable`, `input[type=checkbox]`, table rules, `button`) to align with campaign-suite, **but preserve** dnd-tools' fixed-navbar `padding-top` and existing card layout rules.
- [ ] Slim `src/index.css`: remove the old token definitions now owned by `theme.css`; keep dnd-tools app-shell rules (or move them into `theme.css`/`App.css` as appropriate). Remove the redundant bootstrap `@import` from `index.css` (keep the `main.jsx` import).
- [ ] Import order in `main.jsx`: `theme.css` **before** `index.css` and component styles, so tokens resolve first. (Bootstrap import stays.)

### Phase 1B — Theme state, toggle, and URL carry-over
- [ ] Add `src/context/ThemeContext.jsx` (Provider + `useTheme` hook) mirroring campaign-suite:
  - Init from `localStorage 'theme'` (`'light'` → light, else dark).
  - `useEffect` → `document.body.setAttribute('data-theme', theme)`.
  - `toggleTheme()` flips and persists to `localStorage 'theme'`.
  - **Carry-over:** on mount, read `?theme=` from the URL (`useSearchParams` or `window.location.search`). If present and `light`/`dark`, apply + persist (takes precedence over stored value). Register a key in `utils/localStorage.js` if a new one is introduced (reuse `'theme'` to match campaign-suite).
- [ ] Wrap `<App>` in `<ThemeProvider>` (inside or outside `RuleVersionProvider` — pick one and be consistent).
- [ ] Add a theme toggle button to `NavTop` (icon `fa-solid fa-circle-half-stroke`, or sun/moon), `aria-label="Toggle theme"`.

### Phase 1C — Reskin Bootstrap to the campaign-suite palette
- [ ] **Navbar** (`NavTop.jsx/.css`): replace `navbar-dark bg-dark` look with tokens — band `--background-color-header`, ink `--color-header`; keep Bootstrap navbar structure/JS (collapse).
- [ ] **Cards** (`App.css`): update `.card`, `.card-header`, `.card-body`, `.card-title` to the new token values + campaign-suite card tokens (`--background-color-card`, `--background-color-card-hover`, `--border-color`, `--shadow-color`).
- [ ] **Buttons/forms** (`index.css`/`App.css`): `.btn-outline-primary`, `.form-control`, `.form-select`, `.col-form-label` → token-driven per campaign-suite (`--background-color-input`, `--border-color-input`, `--color-primary*`).
- [ ] **Dropdowns / modals / tables**: reskin via tokens (`--background-color-modal`, dropdown-menu surface, `thead`/`tbody` already token-driven — just new values).
- [ ] **Hardcoded-color audit:** replace hardcoded hex/rgb in the 5 flagged files with tokens:
  - `components/monsters/Encounters.css` (~28 hits)
  - `components/common/Trait.css` (~7)
  - `components/rules/RulesSearch.css` (~6)
  - `components/common/Subrace.css` (~5)
  - `components/2024/WeaponMastery2024.css` (~1)
  - Grep for remaining `#[0-9a-f]{3,8}` / `rgb(` across `src/**/*.css` and convert or document exceptions.

### Phase 1D — Cross-repo theme hand-off (campaign-suite change)
- [ ] In `dnd-campaign-suite/src/components/sidebar/Sidebar.jsx`, update `openRules()` so the opened URL includes the current theme, e.g. append `?theme=${localStorage.getItem('theme') || 'dark'}` (or read `document.body.dataset.theme`) to `RULES_URL`.
- [ ] This is a change in the **other** repo — commit/deploy separately and coordinate. Track as a dependency of the carry-over feature.
- [ ] Keep the existing popup-blocked toast behavior intact.

---

## Acceptance criteria
- [ ] dnd-tools dark & light visuals match the campaign-suite palette (greens `#48A948` / band `#0c481a`; token-driven throughout).
- [ ] Theme toggle works, persists across reloads, and honors `?theme=` on load.
- [ ] Opening dnd-tools from campaign-suite with `?theme=light` renders light (after Phase 1D ships).
- [ ] No unexplained hardcoded colors remain in `src/**/*.css`.
- [ ] `npm run lint`, `npm run test:run`, `npm run build` all pass.

## Risks / open questions
- Token-name mismatches (`header-expanded`) — confirm alias vs keep.
- Bootstrap defaults may fight token overrides — use **targeted, scoped** overrides; **no `!important`**.
- Phase 1D requires editing/deploying campaign-suite; until then carry-over is dormant (dnd-tools still reads the param if present).
- Light-mode contrast: campaign-suite tokens are AA-audited; lean on them rather than inventing colors.

## Testing notes
- Add a small contract test (vitest) that `theme.css` declares every `var(--…)` token it consumes and defines the required light/dark faces (mirror campaign-suite's `index.css.test.jsx` approach).
- Manual: run `npm run dev`, toggle theme, load with `?theme=light`/`?theme=dark`, screenshot both themes and compare side-by-side with campaign-suite.