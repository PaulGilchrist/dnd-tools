# Plan 03 — Look & Feel / Ease-of-Use Improvements

**Goal:** Improve dnd-tools' usability and visual polish. Eight agreed improvements, sequenced by dependency on **Plan 01** (design system + theme).

**Prereq:** Plan 01 should land first — color-coded categories, navbar refresh, and the a11y pass all depend on the token system. Font Awesome (item 1) is technically independent but pairs naturally with the navbar refresh (item 4).

**Sequencing recommendation:**
- **Wave 2:** items **1** (Font Awesome) + **4** (navbar refresh) — foundational chrome.
- **Wave 3:** items **2** (color-coded categories), **5** (print), **8** (loading/empty/error).
- **Wave 4:** items **3** (command palette), **6** (bookmarks + shareable filters), **7** (a11y pass).
- Accessibility (7) is cross-cutting — apply throughout, formalize last.

---

## 1. Font Awesome icons

**Why:** campaign-suite uses Font Awesome 7 throughout; dnd-tools doesn't even import it, so the existing `fa-solid fa-chess` icon in `MonsterCard.jsx` renders broken. Icons improve scannability and match the target look.

- [ ] Add dependency `@fortawesome/fontawesome-free` (match campaign-suite `^7.2.0`).
- [ ] Import `@fortawesome/fontawesome-free/css/all.css` in `src/main.jsx` (per project convention: icons imported via CSS in `main.jsx`, used as `<i className="fa-solid fa-...">`).
- [ ] Add an `icon` field to each entry in `src/config/navRoutes.js`; render `<i className={`fa-solid ${item.icon}`}>` in `NavTop.jsx` (links + dropdown toggles + dropdown items).
- [ ] Add icons to section headers, action buttons (bookmark/add/remove/clear-filter), and filter controls across browsers.
- [ ] Suggested nav icons (confirm with owner): Equipment `fa-shield-halved`, Locations `fa-map-location-dot`, Magic Items `fa-wand-sparkles`, Monsters `fa-dragon`, Names `fa-signature`, Rules `fa-book-open`, Spells `fa-hat-wizard`.
- [ ] Verify the previously-broken `MonsterCard` chess icon now renders.

**Acceptance:** icons render everywhere; no missing-glyph boxes; `npm run lint` passes; matches campaign-suite iconography style.

---

## 2. Color-coded categories

**Why:** campaign-suite already defines tokens for exactly this; adopting them gives dnd-tools' browsers instant visual richness and consistency.

- [ ] Use campaign-suite tokens:
  - Spell levels: `--background-color-spell-level-cantrip/low/mid/high`
  - Magic items: `--background-color-magic-item-type/rarity/attunement`
  - Feats: `--background-color-feat-type`
  - Category filters/badges: `--background-color-category-filter(-hover/-active)`, `--background-color-item-tag(-more)`
- [ ] Apply in: `SpellCard`/`SpellFilter` (level + school badges), `MagicItemCard` (rarity/attunement/type), `Feats` (feat type), `MonsterCard`/type badges (creature type/CR), Equipment browser.
- [ ] Create small **shared** badge/tag components in `components/common/` (e.g., `CategoryBadge.jsx` + scoped CSS) to avoid duplicating markup across browsers (reuse existing code).
- [ ] Ensure badge text meets AA contrast on each token background (pair with item 7).

**Acceptance:** consistent color coding across all browsers; colors driven by tokens (no hardcoded hex); badge text readable in both themes.

---

## 3. Command palette / global search (Cmd/Ctrl-K)

**Why:** likely the single biggest usability win for a reference app — jump to any spell, monster, item, or rule from anywhere.

- [ ] New `components/common/CommandPalette.jsx` (+ scoped `CommandPalette.css`) and `hooks/useSearchIndex.js`.
- [ ] Build a searchable index from existing data hooks (`useSpells`, `useMonsters`, `useMagicItems`, equipment, rules, names). **Lazy-build on first open** to avoid initial-load cost; cache the result.
- [ ] Keyboard: `Cmd/Ctrl-K` opens; arrow keys move; `Enter` selects; `Esc` closes. Selecting navigates via react-router to the item's route (deep link where supported — see item 6).
- [ ] Matching: start with simple substring/case-insensitive; optionally add light fuzzy scoring. Group results by entity type.
- [ ] Accessibility: `role="dialog"`, `aria-modal`, focus trap, `aria-label` on the trigger; keyboard-only operable.
- [ ] Respect ESLint `max-lines: 300` / `max-lines-per-function: 200` — split matching, indexing, and UI into separate files/hooks.
- [ ] Add a search button to the navbar (item 4) as a mouse-accessible trigger.

**Acceptance:** opens via keyboard shortcut and navbar button; matches across entities; selecting navigates correctly; a11y attributes present; no noticeable initial-load regression.

---

## 4. Navbar refresh

**Why:** the current navbar is plain Bootstrap dark with a bare `<select>` for the rule version; refresh it to match campaign-suite and surface theme/search.

- [ ] Icons per nav item (from item 1) and clearer active states via tokens.
- [ ] Replace the 5e/2024 `<select>` with a **segmented toggle** (two buttons / toggle group) styled with tokens; keep the same `RuleVersionContext` behavior + persistence.
- [ ] Add the **theme toggle** button (from Plan 01).
- [ ] Add a **search** button that opens the command palette (item 3).
- [ ] Keep Bootstrap's collapse for mobile; ensure toggle/search/theme fit responsively.
- [ ] Band/ink colors from tokens (`--background-color-header`, `--color-header`).

**Acceptance:** navbar matches campaign-suite look; version control is an obvious segmented toggle; theme + search reachable; responsive at mobile widths.

---

## 5. Print stylesheet

**Why:** campaign-suite has a full `@media print` sheet; D&D reference content (stat blocks, spells, items) is commonly printed for handouts.

- [ ] Add print rules (new `src/styles/print.css` imported in `main.jsx`, or a section in `index.css`):
  - Hide chrome: nav, filters, buttons, search, theme toggle via a `.no-print` class.
  - `.force-print` for content that must appear.
  - `page-break-inside: avoid` for cards / stat blocks / spell entries; `page-break-after: avoid` for headings.
  - Black-on-white token overrides in `@media print` (mirror campaign-suite's print block: `--color-header: black`, etc.).
- [ ] Add `.no-print` / `.force-print` utility classes and apply them to nav/filter/action controls.

**Acceptance:** spells/monsters/items print cleanly as handouts; nav and interactive chrome hidden; headings don't orphan.

---

## 6. Bookmarks + shareable filters

**Why:** extend favorites beyond monsters, and make filtered views shareable/bookmarkable deep links.

- [ ] **Bookmarks:**
  - `MONSTERS_BOOKMARKED`, `MAGIC_ITEMS_BOOKMARKED`, `EQUIPMENT_ITEMS_BOOKMARKED` already exist in `utils/localStorage.js`. Add `SPELLS_BOOKMARKED` and `NAMES_BOOKMARKED`.
  - Add a shared bookmark hook + UI (e.g., `hooks/useBookmarks.js` + a `BookmarkButton` in `components/common/`) reused across browsers; show a "Bookmarked" filter toggle / count.
- [ ] **Shareable filters:**
  - Encode each browser's filter state into URL query params via `useSearchParams` so a filtered view is a shareable deep link.
  - On load, **URL params take precedence** over localStorage; then fall back to stored filters.
  - Scope to the main browsers (spells, monsters, magic items, equipment, rules). Add a "Copy link" action.
  - Watch ESLint line limits — factor per-browser filter serialization into small helpers.

**Acceptance:** bookmarking works for spells/names (and existing entities); a filtered URL reproduces the exact view on load; copy-link produces a working deep link.

---

## 7. Accessibility / contrast pass

**Why:** campaign-suite is AA-audited; dnd-tools' `lightgreen`-on-`#232` likely fails AA. The token port (Plan 01) fixes most of this — formalize and extend it.

- [ ] Replace any remaining hardcoded colors with tokens (item 1C audit + anything found here).
- [ ] Verify **WCAG AA** contrast for text-on-background, especially headers and color-coded badges (item 2). Use campaign-suite's audited pairs where possible.
- [ ] Add `:focus-visible` styles for keyboard users; `aria-label` on icon-only buttons (theme toggle, search, bookmark, copy-link).
- [ ] Ensure keyboard operability for dropdowns, cards, command palette, and lists; add a visible focus indicator.
- [ ] Honor `prefers-reduced-motion` for transitions/animations.

**Acceptance:** contrast checks pass (tool or manual); keyboard-only traversal works end-to-end; icon buttons have accessible names; reduced-motion respected.

---

## 8. Loading / empty / error states

**Why:** consistent feedback prevents blank screens and dead ends.

- [ ] **Loading:** skeleton or spinner for data fetches (improve the `Suspense` fallback in `App.jsx` + per-page loading states via existing data hooks).
- [ ] **Empty:** "No results match your filters" with a **Clear filters** action.
- [ ] **Error:** error boundary + per-fetch error messages (leverage `dataService` `handleError`); never a silent blank.
- [ ] **Long lists:** back-to-top button; keyboard navigation (arrow/enter) where lists are interactive.

**Acceptance:** no blank screens on slow loads; clear messaging for empty and error states; long lists have quick navigation; states are consistent across browsers.

---

## Cross-cutting risks
- Command palette (3) and shareable filters (6) are the largest — split across files/hooks to respect ESLint limits.
- Bootstrap + custom overrides: **no `!important`**; scope component styles; reuse existing global CSS.
- URL-param encoding for filters (6) must handle special characters and version-aware keys.
- Keep changes consistent with `navRoutes.js`, `RuleVersionContext`, and existing data hooks (no raw fetch).

## Testing notes
- Add tests beside each new component/hook (PascalCase match). For the command palette and filter serialization, add focused unit tests.
- Manual pass in both themes + print preview; screenshot key browsers before/after.
- Run `npm run lint` and `npm run test:run` after each wave; full suite once at the end.