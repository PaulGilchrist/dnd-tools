# bug-monster-lore-subtype-url-sync

### Summary
Monster-lore's URL ↔ expansion sync covers the type-group and monster levels but NOT the subtype level: expanding a subtype in place never writes `?index=`, collapsing a subtype never clears it, and collapsing an expanded monster wipes the URL entirely even while its parent subtype stays expanded — so reload/share loses or resurrects the wrong subtree state.

### Steps to reproduce
Start from `http://localhost:5173/dnd-tools/monsters/lore` (dev server, any rule version — the lane is version-agnostic).

**A. Subtype expansion never writes the URL:**
1. Navigate to `http://localhost:5173/dnd-tools/monsters/lore?index=dragon` — the Dragon group expands.
2. Click the "Red Dragons" subtype card header to expand it in place.
3. Observe the address bar: it still reads `?index=dragon` (the group target). Reload the page — the subtype expansion is lost; only the Dragon group re-expands.

**B. Subtype collapse leaves a stale URL that re-expands on reload:**
1. From `?index=dragon` with the Red Dragons subtype expanded (step 2 above), click the subtype header again to COLLAPSE it.
2. Observe the address bar: `?index=` still carries the subtype/group target from before — collapsing wrote nothing.
3. Variant: cold-load `http://localhost:5173/dnd-tools/monsters/lore?index=red-dragons` (subtype expands via deep link), click the subtype header to collapse it, then reload — the collapsed subtype RE-EXPANDS from the stale URL. (This is the exact stale-target behavior `e6b503d` fixed at the monster level, still present one level up.)

**C. Monster collapse wipes the URL while the subtype is still expanded:**
1. Cold-load `http://localhost:5173/dnd-tools/monsters/lore?index=red-dragons` — group + subtype expand.
2. Click "Adult Red Dragon" to expand its stat block in place — URL correctly becomes `?index=adult-red-dragon`.
3. Click "Adult Red Dragon" again to collapse ONLY the monster — URL clears to `` (empty), yet the Red Dragons subtype card remains expanded (`.active`).
4. Reload — everything collapses: the still-expanded subtype (and its open card) is lost because the URL no longer carries it.

### Expected behavior
The URL reflects the current expansion state at every level of the accordion, matching the contract `e6b503d` established ("expand writes `{ index }`, collapse clears it, same push semantics as the group-header path"):
- Expanding a subtype in place writes `?index=<subtype-index>` (the cold deep-link path already resolves subtype-granularity targets — `?index=red-dragons` expands group + subtype — so the URL schema treats subtypes as first-class targets).
- Collapsing a subtype clears/rewrites the URL so a reload does not resurrect the collapsed subtree.
- Collapsing a monster while its parent subtype remains expanded rewrites the URL to the subtype (deepest live target), rather than clearing it outright.

### Actual behavior
- Subtype expand: no URL write (address bar keeps the parent-group or stale target); reload loses the expansion.
- Subtype collapse: no URL clear; a stale `?index=<subtype>` re-expands the collapsed subtype on reload (verified: cold `?index=red-dragons` → collapse → reload → subtype active again).
- Monster collapse with subtype open: URL cleared to `` while `subActive` stays `true`; reload collapses everything (verified: `groupActive: null, subActive: null` after reload).

### Likely location
Confident: `src/components/monsters/MonsterLore.jsx`.
- `expandCard` (lines 77–80) — the subtype-level handler passed to `SubtypeCard` — sets `shownCard`/`shownMonster` but never calls `setSearchParams`, unlike its siblings `showSubtype` (lines 91–100, group level, syncs both directions) and `expandMonsterCard` (lines 86–89, monster level, syncs both directions since `e6b503d`).
- `expandMonsterCard`'s collapse branch (`setSearchParams({})`) unconditionally clears the URL without considering a still-expanded `shownCard` subtree.
- The cold deep-link effect (lines ~107–139) already resolves subtype-granularity `?index=` via the `foundSubtype` branch, so the read side exists; only the write side is missing.
- Secondary observation while probing (NOT part of this bug's scope, worth a look during the fix): `expandCard(index, false)` clears `shownCard` but never clears `shownMonster`, and monster cards only render inside an expanded subtype — so a monster expanded, subtype collapsed, subtype re-expanded may resurrect the old monster expansion from stale state.

### Suggested fix
Give `expandCard` the same URL semantics as its siblings, keyed on deepest-live-target:
- Expand branch: `setSearchParams({ index })` alongside `setShownCard(index)`.
- Collapse branch: clear the URL only when it points at the collapsing subtype (or unconditionally, since `expandCard(true)` already resets `shownMonster` — collapsing the subtype makes the monster target dead too).
- `expandMonsterCard` collapse branch: instead of `setSearchParams({})`, write the parent subtype's index when `shownCard` is still set (the parent lookup already exists in the cold deep-link effect's `parentSubtype` logic).
Lock the three directions in a colocated test alongside `MonsterLore.urlSync.test.jsx` (7 tests there cover group + monster; subtype is the gap).

### Severity
Minor UX issue — state-persistence/shareability gap, not data integrity. The expansion controls themselves work (real clicks expand/collapse correctly); what's broken is the URL contract's consistency across the accordion's three levels, which degrades reload fidelity, back-button semantics, and shareable links for subtype-level browsing. `e6b503d` explicitly targeted sibling parity and missed this level.