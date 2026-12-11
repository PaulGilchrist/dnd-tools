# bug-light-theme-print-ink-shadowed

### Summary
Under the LIGHT theme, printed output violates the print stylesheet's black-on-white contract: every element whose ink resolves through `var(--color-header)` — all `<b>` (monster stat-block labels / action names), h3–h6 section headings, and card-header chrome — prints in light-green `rgb(123, 200, 123)` on white (2.02:1 contrast), because the `[data-theme="light"]` token declarations sit on BODY (ThemeContext sets `data-theme` on `document.body`) and shadow print.css's `:root`-level `@media print` overrides for every descendant.

### Steps to reproduce
1. Fresh tab at `http://localhost:5173/dnd-tools/spells` (dev server, `/dnd-tools/` base). Click the nav theme toggle (`.navTop-theme-toggle`) once so the app is on the LIGHT face (`document.body[data-theme="light"]`, `localStorage.theme='light'`).
2. Activate print media emulation (`browser_emulate_media({media:'print'})` / DevTools rendering panel). Verify active: `window.matchMedia('print').matches === true`, `getComputedStyle(document.documentElement).fontSize === '12px'`.
3. Read `getComputedStyle(document.querySelector('.main-content .card .card-header > div > i')).color` (the spell school text, e.g. "evocation").
4. Wider sweep: navigate to `http://localhost:5173/dnd-tools/monsters/search?index=aarakocra` (deep link expands the card under print emulation), then census `getComputedStyle(b).color` over all `.main-content b`.
5. CONTROL (proves theme-dependence, not a probe artifact): `localStorage.setItem('theme','dark')` + full reload under the SAME print emulation, re-read the same elements.

### Expected behavior
print.css's documented intent — its header comment ("black-on-white, chrome hidden") and its `@media print { :root { --color-header: black; … } }` token block — holds on EVERY theme face, exactly as it does under the dark theme (playbook: "dark theme prints black-on-white, computed-styles-verified"). Printed ink should be black on white regardless of the screen theme.

### Actual behavior
Light theme + print emulation:
- `.card-header > div > i` computes `rgb(123, 200, 123)`; the header band background prints WHITE (`rgb(255,255,255)`) → ink-vs-background contrast **2.02:1** (WCAG AA needs 4.5:1).
- All **15/15** stat-block `<b>` labels on expanded aarakocra (`Armor Class:`, `Hit Points:`, `Speed:`, `Skills:`, …) compute `rgb(123, 200, 123)`.
- The print `:root` override IS active at html level (`documentElement` `--color-header` reads `black`) — but body-level inheritance shadows it: `getComputedStyle(document.body).getPropertyValue('--color-header')` reads `rgb(123, 200, 123)` under light vs `black` under dark.
- CSSOM walk of the `<i>` element shows three matching color rules: index.css `.card-header > div > i …` → `var(--color-header)` (0,1,2); index.css `.card-header > div > :not(b):not(.card-title):not(.category-badge)` → `var(--color-header)` (**(0,3,2) — the winner**); print.css `body .card-title, body .card-header > div > i, body .card-header > div > span:not(.category-badge)` → `#000` ((0,1,3) — LOSES on specificity, so the direct print rule never rescues header chrome either).
- Dark-theme control: 15/15 `<b>` black, `<i>` black, body `--color-header` = `black` (no body-level declaration under dark → descendants inherit the print `:root` override).

### Likely location
Confident — a cascade interaction, not a single bad rule:
- `src/styles/theme.css` `[data-theme="light"]` (line ~209) declares `--color-header: rgb(123, 200, 123)` (and `--color-header-inner: #070`); the selector matches BODY because `src/context/ThemeContext.jsx` does `document.body.setAttribute('data-theme', theme)`.
- `src/styles/print.css` `@media print { :root { --color-header: black; --color-header-inner: black; … } }` overrides only at html level — inheritance from body's own declaration always beats an html-level custom property.
- `src/index.css`: bare `b { color: var(--color-header) }` (0,0,1), h3–h6 family, and the `.card-header > div > :not(b):not(.card-title):not(.category-badge)` fallback (0,3,2 — out-specifics print.css's direct `#000` rule (0,1,3)).
- Consumers reachable in print: bare `b` (monster stat-block labels/action names, generic field labels), h3–h6 (rules-lane section headings), `.card-header`/header children (App.css `.card-header`, index.css header rules), StateMessage/WeaponMastery2024 headings. `.card-title` IS rescued (print.css's direct `body .card-title { color:#000 }` beats App.css `.card-title` (0,1,0)) — the title prints black while its surrounding chrome prints green, an internal inconsistency within the same header.
- SECONDARY inconsistency (same mechanism, lower severity): light face's `--color-header-inner: #070` shadows the print `--color-header-inner: black` → its index.css consumer prints dark-green (~5:1, readable) instead of the intended black.
- Pre-existing: NOT caused by the 2026-12-11 spell-badge-contrast commit (`063515a`) — the same shadowing applied pre-fix (the fallback rule was (0,2,1), still beating (0,1,3)). The badge commit's print.css comment ("Cards print on white with black ink") documents the intent this breaks; the badge fix itself is correct (badges keep their own ink at 5.14–9.46:1 on both faces under print — verified live this run).

### Suggested fix
Re-declare the print token block at selectors that reach BODY on every face. In print.css `@media print`, change `:root { …tokens… }` to `:root, [data-theme], body:not([data-theme]) { …same tokens… }`:
- `[data-theme]` (0,1,0) TIES the light face and wins on import order (main.jsx imports theme.css → index.css → print.css — print.css is last).
- `body:not([data-theme])` (0,2,1) covers the no-JS fallback face (which mirrors the light tokens).
- A bare `body { … }` selector is NOT sufficient — (0,0,1) loses to the light face's (0,1,0) regardless of order.
- Dark-theme behavior is unchanged by construction (no body-level declaration exists under dark; the `:root` coverage is retained).
Verify with the computed-styles probe from this bug file (light + dark × print) and consider locking it the way `theme.tokens.test.js` locks the token faces — note jsdom has no real media-emulation seam, so a source-level scan (print.css declares the token block on the three-face selector set) is the practical lock, mirroring `spellBadgeContrast.test.js`'s ink-stealer scan approach.

### Severity
Broken feature — the print stylesheet exists to produce readable handouts; light-theme users (a first-class nav-toggle setting) get 2.02:1 ink on every printed stat-block label and header, across every lane (shared tokens). Not a data-integrity risk; the dark face prints correctly, so this is a light-face-only print-legibility break.

## Resolution

**FIXED — 2026-12-11.** Diagnosis confirmed exactly as filed (cascade shadowing, not data; `public/data/` untouched).

### What was actually wrong
- `src/context/ThemeContext.jsx:57` sets `data-theme` on `document.body`, so theme.css's `[data-theme="light"]` token block (line 209: `--color-header: rgb(123, 200, 123)`, `--color-header-inner: #070`) computes on BODY. A custom property resolves where it is DECLARED, so body's own declaration shadowed print.css's `@media print { :root { … } }` override for every descendant — the html-level token read `black` while body-level read green (reproduced live exactly as documented: `<i>` = `rgb(123,200,123)`, 15/15 aarakocra `<b>` green, dark control all black).
- One correction to the bug file's suggested-fix specificity note: `body:not([data-theme])` is **(0,1,1)**, not (0,2,1) — `:not()` carries the specificity of its argument. The reasoning is unaffected: it TIES theme.css's identically-shaped fallback-face selector and wins on import order (main.jsx: theme.css → index.css → print.css, last). A bare `body` (0,0,1) would indeed lose to the light face's (0,1,0) regardless of order.

### Files changed
- `src/styles/print.css` — the `@media print` token block selector changed from `:root` to `:root, [data-theme], body:not([data-theme])` (+ explanatory comment). Token values unchanged; dark face unchanged by construction (`[data-theme]` also matches `body[data-theme="dark"]`, declaring the same black it previously inherited from `:root`).
- `src/styles/printTokens.test.js` (NEW) — regression lock, co-located with the existing `theme.tokens.test.js`/`spellBadgeContrast.test.js` source-level-scan convention (jsdom has no media-emulation seam). Four assertions: (1) exactly one `--color-header` token block, inside `@media print`; (2) the block covers all three faces (`:root`, `[data-theme]`, `body:not([data-theme])`); (3) conditional-coverage non-vacuity — every theme.css face that declares `--color-header` on a body-level selector must have matching print coverage; (4) the block still maps the key tokens to black/white and keeps `font-size: 12px`.

### Verification
- **Lock proven against pre-fix state**: temporarily restored the `:root`-only selector → 2 of 4 tests failed; restored the fix → 4/4 pass.
- **Tests**: `npx vitest run src/styles/printTokens.test.js` 4/4; `npx vitest run src/styles/` 20/20 (3 files, incl. `theme.tokens.test.js` + `spellBadgeContrast.test.js` — no regressions); `npm run lint` zero errors/warnings.
- **Live re-verification** (Playwright, isolated `qa-printfix` partition — closed, partition discarded; persistent profile untouched; only key touched was `theme`):
  - LIGHT + print emulation (`matchMedia('print')` true, root font 12px): `.card-header > div > i` = `rgb(0, 0, 0)` (was green); body `--color-header` = `black` (was green); 15/15 expanded-aarakocra stat-block `<b>` = `rgb(0, 0, 0)` (was 15/15 green); rules-general heading census H2×6 + H3×48 + H5×172 = 226/226 `rgb(0, 0, 0)`; `.card-title` still black.
  - DARK + print CONTROL: 15/15 `<b>` black, `<i>` black — no regression.