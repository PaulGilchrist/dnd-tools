# bug: typed filter refinements are stomped back to the URL param on any card expand/collapse (all useUrlFilterReapply lanes)

### Summary
On any of the four filter lanes, when the URL carries filter params (e.g. a copied share link `?name=fire`) and the user then refines the filter by typing/selecting, the very next `?index=` URL write (clicking a card header to expand OR collapse) re-fires the `useUrlFilterReapply` effect, which reloads the URL-precedence filter and STOMPS the user's typed state — the input reverts to the URL value, the roster snaps back, the persisted storage key is overwritten, and the card the user just clicked does NOT expand (it is now hidden by the reverted filter, rendering DeepLinkHiddenNotice instead).

### Steps to reproduce
1. Cold-load `http://localhost:5173/dnd-tools/spells?name=fire` (URL-param branch; 7 cards; `#name` shows `fire`).
2. Type `cone` into `#name` — roster narrows to 1 card (Cone of Cold), input shows `cone`, `spellFilter` persists `name:"cone"`.
3. Click the Cone of Cold card header to expand it (`#cone-of-cold .card-header [role="button"]`).

### Expected behavior
The typed refinement survives: input stays `cone`, Cone of Cold expands (`.card.active#cone-of-cold`), URL merges to `?name=fire&index=cone-of-cold` (or the lane drops the stale param), and the persisted key keeps `cone`. The hook's own contract comment claims "the typed-filter path never carries URL params, so the effect can never fight typing" — that premise fails once a param-carrying URL is refined by typing.

### Actual behavior
Observed live (2026-12-13, dev server, run 66, fresh isolated partition):
- After step 3: `#name` = `fire` (typed `cone` discarded), roster back to 7 cards, `localStorage spellFilter` = `name:"fire"` (typed filter overwritten in storage too), `activeId` = null (the clicked card did NOT expand), `.deep-link-hidden-notice` rendered ("Cone of Cold is hidden by your current filters"), URL `?name=fire&index=cone-of-cold`.
- Sibling scope CONFIRMED on monsters: `http://localhost:5173/dnd-tools/monsters/search?name=goblin` (9 cards) → type `bug` (4 cards, Bugbear first) → click Bugbear → input reverts to `goblin`, roster back to 9, `monsterFilter` overwritten to `goblin`, `activeId` null, hidden notice rendered. magic-items/equipment wire the same shared hook + mount loaders (same code path; not separately probed).
- CONTROL (bare URL, no params): `/dnd-tools/spells` → type `cone` → expand → typed filter SURVIVES (`cone` kept, card expands at `.card.active#cone-of-cold`, URL only `?index=cone-of-cold`) — the `hasFilterParams` gate bails correctly; the stomp is specific to the param-carrying path.
- Console: 0 errors throughout — the failure is silent (no feedback that the typed filter was discarded).

### Likely location
Confident: `src/hooks/useUrlFilterReapply.js` — the effect's re-apply has no divergence guard: when `loadFilter(filterKey, searchParams)` (URL branch wins) differs from the CURRENT filter state, it unconditionally `setFilter(next)`. The lane-side `?index=` writers (`cardIndexParams` merge/strip via `setSearchParams` in SpellCard/MonsterCard/etc.) change `searchParams`, re-firing the effect. The hook comment's "never fight typing" claim only holds for param-less URLs. The four consumers: `src/components/spells/Spells.jsx`, `src/components/monsters/MonsterSearch.jsx` (+ `useMonsterFilter`), `src/components/magic-items/`, `src/components/equipment-items/`.

### Suggested fix
Give the re-apply effect a divergence guard so it only re-applies when the location change actually CARRIES the filter the user should see — e.g. compare the URL params against the params the last re-apply/mount load produced (a ref of the last-applied `location.search`): if the user has changed filter STATE since the last URL-derived load (state ≠ last-loaded), a pure `?index=`-only search change should bail instead of re-applying. Alternative: have the `?index=` writers strip stale filter params or sync typed state into the URL (bigger change). First check `useUrlFilterReapply.test.js` consumers (`<Lane>.backNavFilter.test.jsx`) — the Back/Forward re-apply contract must keep working (Back onto a param entry SHOULD re-apply; the guard must distinguish "location moved to a different filter entry" from "location moved only in ?index=").

### Severity
Broken feature — a plain card-click silently discards user input (both in-memory state and the persisted key) AND defeats the click's own purpose (the card doesn't expand; a misleading "hidden by filters" notice appears instead). Reachable through normal use of any share-link/deep-link URL followed by filter refinement. Not data-integrity-risk (storage stays self-consistent) but clearly beyond minor UX.