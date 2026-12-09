# Bug: Monster search deep link expands the target card but never scrolls it into view (load race)

### Summary
Cold-loading `http://localhost:5173/dnd-tools/monsters/search?index=<monster>` expands the target stat block but leaves the page at the top — the target sits below the fold (observed at 1072px with an 883px viewport) and no scroll ever happens, because the scroll effect runs once on mount while the monster list is still loading and the element does not exist yet.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/monsters/search?index=adult-black-dragon` directly (fresh load, no prior navigation).
2. Wait 3–4 seconds (well past data load).
3. Observe: the Adult Black Dragon card IS expanded (Legendary/Lair Actions rendered — verified `innerText` contains "Legendary Actions"), but `window.scrollY === 0` and `document.getElementById('adult-black-dragon').getBoundingClientRect().top === 1072` (below the 883px viewport). The recipient of the link sees the top of an alphabetical monster list with no indication of where the target is.
4. Contrast: the equivalent spells deep link (`/dnd-tools/spells?index=wall-of-fire`) DOES scroll correctly (observed `scrollY 34187`, target at exactly the 61px navbar offset).

### Expected behavior
Deep-linked monsters scroll into view after the list renders, as spells/magic items do.

### Actual behavior
No scroll, ever, on cold load. (Warm in-page expansion via clicking a card does scroll — the effect re-runs when `shownCard` changes and the element exists.)

### Likely location
Confident: `src/components/monsters/MonsterSearch.jsx` lines 18–27 — the scroll effect is keyed on `[shownCard]` only and does `document.getElementById(shownCard)` inside a single `requestAnimationFrame`. On cold load `monstersLoading` is true, the component renders `<Loading />`, the element is null, and the effect never re-runs when `monstersData` arrives. Compare `src/data/utils.js` `scrollIntoView` (used by Spells/MagicItems/Lore) which retries via a 300ms `setTimeout` — still racy for slow loads but empirically works; the robust fix keys the effect on `[shownCard, monstersLoading]` (or `monstersData`).

### Suggested fix
```js
useEffect(() => {
    if (shownCard && !monstersLoading) {
        requestAnimationFrame(() => {
            const element = document.getElementById(shownCard);
            if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }
}, [shownCard, monstersLoading]);
```
Also consider unifying on the shared `scrollIntoView` util (61px navbar offset) — note this component uses `block: 'center'` while every other lane uses top-of-viewport + offset; the inconsistency is itself worth a UX decision.

### Severity
Broken feature (partial) — deep links are a shipped, headline feature ("shareable filters"/Plan 03 item 6); half of them (monsters) silently fail to show the shared target. Also affects the documented "deep link expands AND scrolls" behavior expectation.

## Resolution

**FIXED 2026-12-09.** Root cause confirmed exactly as guessed: the scroll `useEffect` in `src/components/monsters/MonsterSearch.jsx` was keyed on `[shownCard]` only and did a single `requestAnimationFrame` + `getElementById`. On cold load `useMonsters()` starts with `loading: true` (`useDataCache`: `useState(!cached)`), the component renders `<Loading />`, the target element does not exist, and the effect never re-runs when the fetch resolves. One addition to the original diagnosis: the component also **duplicated** scroll logic that already exists in the shared `scrollIntoView` util (`src/data/utils.js`, 300ms delay + 61px navbar offset) used by Spells/MagicItems/Equipment — the `block: 'center'` inconsistency flagged in the improvement backlog ("Scroll-position inconsistency").

### Fix (mirrors the spells-lane pattern, per backlog endorsement)

`src/components/monsters/MonsterSearch.jsx`:
- Moved the `useMonsters()` call above the scroll effect (the new deps array references `monstersLoading`, which would otherwise be a TDZ error).
- Effect now keyed on `[shownCard, monstersLoading]` with a `!monstersLoading` guard — deterministic re-run when the list renders, instead of the util's timing-based 300ms guess.
- Replaced the inline `getElementById` + `scrollIntoView({ behavior: 'smooth', block: 'center' })` with the shared `scrollIntoView(shownCard)` util via `requestAnimationFrame`, identical to `src/components/spells/Spells.jsx` line 52. Deep-linked monsters now land at the 61px navbar offset like every other lane (UX unification the backlog explicitly sanctioned: "Pick one (the util)").

`src/components/monsters/MonsterSearch.test.jsx`:
- Mocked `../../data/utils` (`scrollIntoView: vi.fn()`, sibling convention from Conditions/MonsterLore tests) and replaced the two `mockElement.scrollIntoView` assertions.
- Added `describe('deep-link scroll on cold load')` regression tests locking the broken behavior: (1) no scroll attempted while `loading === true`, (2) `scrollIntoView('goblin')` fires once loading flips to false with `?index=goblin` set (fails against the old code — the effect never re-ran).

Version-agnostic lane: `/2024/monsters/search` redirects to `/monsters/search`; no 2024 sibling component needed the same fix. Monster **lore** deep links (separate bug file) untouched.

### Verification

- **Repro before fix** (cold load `?index=adult-black-dragon`, 795px viewport): `scrollY 0`, `#adult-black-dragon` `getBoundingClientRect().top === 1072` (below fold), card expanded ("Legendary Actions" present) — bug confirmed exactly as filed.
- **Repro after fix** (same URL, fresh load): `scrollY 1011`, element `top === 61` (exact navbar offset, 1011 = 1072 − 61, scroll fully settled), card expanded, 0 console errors.
- **Adjacent sanity (warm expansion)**: on `/monsters/search`, JS-clicked the `yuan-ti-malison-type-3` card header → URL updated to `?index=yuan-ti-malison-type-3`, `.card.active` set, element settled at `top === 61`. (First measurement at 1500ms caught the 46k-px smooth scroll mid-flight at top 1653 — see playbook pitfall appended.)
- **Tests**: `MonsterSearch.test.jsx` 14/14 pass; touched-area run `src/components/monsters/` + `src/data/utils.test.js` = 8 files / 114 tests pass; `npm run lint` clean (0 errors, 0 warnings).
- **Hygiene**: `git status --porcelain public/data/` empty; localStorage byte-identical to pre-probe snapshot (no keys created/changed; nothing to clean).