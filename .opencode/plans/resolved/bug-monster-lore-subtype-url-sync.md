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

## Resolution

**FIXED 2026-12-11.** The "Likely location" diagnosis was confirmed verbatim against the code — all three manifestation classes reproduced live in the browser before the fix (isolated `qa-bugfix-subtype-sync` context; persistent profile untouched) and all three were re-verified fixed after it.

### What was wrong
`src/components/monsters/MonsterLore.jsx`, both handlers, exactly as the bug file guessed:
1. `expandCard` (subtype level) never called `setSearchParams` — expand wrote nothing (A), collapse left the stale target that re-expanded on reload (B), and its collapse branch also never cleared `shownMonster` (the line-41 secondary observation).
2. `expandMonsterCard`'s collapse branch wrote `setSearchParams({})` unconditionally, wiping the URL while the parent subtype stayed expanded (C). This superseded part of the `e6b503d` contract: at the monster level, collapse-clears is only correct when NO parent subtree is live.

The read side (cold deep-link effect's `foundSubtype` branch) was already correct, as the bug file noted — only the write side was missing.

### Fix (files changed)
- `src/components/monsters/MonsterLore.jsx` — minimal, sibling-consistent:
  - `expandCard` expand branch: `setSearchParams({ index })` alongside `setShownCard(index)`.
  - `expandCard` collapse branch: `setSearchParams({})` (clear — per the fix-verification seed "subtype collapse clears it") + `setShownMonster('')` (secondary observation: the collapse branch now mirrors the expand branch's reset, so a re-expanded subtype never resurrects a monster from the dead subtree).
  - `expandMonsterCard` collapse branch: rewrites to the deepest live target — the monster's parent subtype looked up from raw `subtypesData` (`subtype.monsters?.includes(index)`, the same shape the deep-link effect's `parentSubtype` logic matches on) — and still clears for monsters without a subtype (`monstersWithoutSubtype`).
- `src/components/monsters/MonsterLore.urlSync.test.jsx` — the existing "collapsing the in-place-expanded monster CLEARS ?index=" test locked the OLD (buggy) contract and was rewritten to the new one (collapse → `?index=black-dragons`, subtype still `.active`); fixture gained `shadow-drake` (Dragon-type monster in NO subtype → exercises the no-parent clear branch); 6 new tests lock: subtype expand writes, reload-at-written-URL re-expands, subtype collapse clears, cold-deep-linked subtype collapse clears (no stale resurrection), subtype collapse drops the inner monster (re-expand shows it collapsed), and monster-without-subtype collapse still clears. 13/13 in the file.

No data changes — `public/data/` untouched (`git status --porcelain public/data/` empty). The lane is version-agnostic (consolidated `monsters.json` + `monster-types.json` + `monster-subtypes.json`; single route `/monsters/lore`), so there is no dual-ruleset sibling to fix; `SubtypeCard.jsx` needed no changes (the handlers it receives live in MonsterLore).

### Verification
- **Live re-repro (Playwright, isolated context, real clicks)** — all three classes now behave as Expected:
  - A: `?index=dragon` → click Red Dragons header → URL rewrites to `?index=red-dragons`; reload → group + subtype both re-expand.
  - B: cold `?index=red-dragons` → collapse subtype → URL clears to ``; reload → `groupActive: null`, collapsed subtype does NOT re-expand.
  - C: cold `?index=red-dragons` → expand Adult Red Dragon (`?index=adult-red-dragon`) → collapse monster → URL rewrites to `?index=red-dragons` (NOT empty), subtype stays `.active`; reload → Dragon group + Red Dragons subtype restored.
  - Adjacent sanity: group-header accordion unchanged (toggle-off clears, toggle-on writes `Dragon`); monster cold deep link still expands group+subtype+monster with the URL kept; zero console errors.
- **Tests**: `MonsterLore.urlSync.test.jsx` 13/13; `src/components/monsters/` folder 131/131; `src/components/2024/monsters/` 37/37 (SubtypeCard consumer sanity). Lint: zero errors, zero warnings.

### Residual notes (pre-existing, out of scope — same stale-state family)
- The line-41 secondary observation's fully-stale path (browser BACK onto a subtype-granularity URL while `shownMonster` is stale) also involves the deep-link effect's `foundSubtype` branch not resetting `shownMonster`; the in-place paths are now clean (both `expandCard` branches reset it). Not unit-lockable in the MemoryRouter harness without a history object.
- Group-level toggle (`showSubtype`) likewise never clears `shownCard`/`shownMonster` — collapsing and re-expanding a GROUP resurrects the subtype/monster expansion from stale state (observed live during sanity checks). Pre-existing, unchanged by this fix, and not part of any filed bug.