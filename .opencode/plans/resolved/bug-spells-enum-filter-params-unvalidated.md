# bug-spells-enum-filter-params-unvalidated

### Summary

The spells lane is the only lane that loads filters from URL params, and enum-valued params (`castingTime`, `class`, `status`) pass through `paramsToFilter`/`sanitizeFilter` with NO vocabulary validation — a hand-built URL with a bogus enum value produces a filter state the UI can never represent: the controlled `<select>` displays "All" (Chrome falls back to the first option for a non-matching value) while the effective filter silently excludes everything — or, for `status`, silently behaves as "All". The user sees a form claiming "All" on every axis alongside a zero-result empty state that blames the filters.

### Steps to reproduce

1. Fresh tab (or cleared `spellFilter`), rule version 5e.
2. Navigate to `http://localhost:5173/dnd-tools/spells?castingTime=Bogus` (any unknown string for a select-backed axis works; `class=Bogus` behaves the same).
3. Observe: 0 spell cards + "No spells match your filters … Reset filters" empty state — while the Casting Time select visibly reads **"All"** (verified: `select.value === 'All'`, `selectedIndex === 0`, selected option text "All").
4. Read `localStorage.getItem('spellFilter')` → `{"castingTime":"Bogus", …}` — the persisted filter carries the garbage value; the displayed form does not.
5. Contrast axis: `?status=Bogus` → **341 cards** (the bogus value matches NOTHING in the predicate's two `===` branches, so nothing is excluded — it silently acts as "All"), select still displays "All". Same garbage input class, opposite outcomes across axes.
6. Control: `?castingTime=Action` → 256 cards, select displays "Action", persisted filter matches the display. No divergence.

### Expected behavior

URL-loaded enum params should be clamped to the lane's known vocabulary at the URL boundary — the same parity discipline the file already applies to numerics and names (`paramsToFilter` clamps `levelMax=0` → default and clamps `?name=` at `MAX_NAME_LENGTH`, with comments establishing "URL-vs-UI parity" as the standard). An unknown `castingTime`/`class`/`status` should fall back to `'All'`, so the effective filter, the displayed selects, and the persisted key always agree.

### Actual behavior

- `?castingTime=Bogus` → 0 cards; select displays "All"; `spellFilter` persists `"castingTime":"Bogus"`. The empty state blames the filters while every visible control reads "All" — no user-visible explanation of the zero results (only "Reset filters" recovers).
- `?class=Bogus` → 0 cards, same display divergence (no spell has class "Bogus", so everything is excluded).
- `?status=Bogus` → 341 cards (predicate's `status === 'Known'` / `status === 'Prepared or Known Ritual'` branches never fire for an unknown value, so no spell is excluded) — the axis silently no-ops instead of failing loudly like its siblings.
- Hostile numeric probes in the same class are handled better: `?levelMin=abc` → NaN repaired to default 0 by `sanitizeFilter`'s `Number.isFinite` check (341 cards, input shows 0); `?levelMax=-3` → renders the inverted-range hint. So the numeric axes have boundary discipline; the enum axes have none.
- Console: clean (no errors/warnings beyond nothing — silently accepted).

### Likely location

Confident: `src/utils/filterUrl.js` — `paramsToFilter` (lines 34–73) coerces `levelMin`/`levelMax` and clamps `name`, but passes `castingTime`/`class`/`status`/`bookmarked` strings through untouched; `src/utils/localStorage.js` `sanitizeFilter` (line 84) only type-checks (`typeof value !== defaultType`), never vocabulary. The select-back display fallback is `src/components/common/SpellFilter.jsx` (controlled `<select value={filter.castingTime ?? 'All'}>` with a hardcoded option list — no option matches "Bogus"). Note the predicate asymmetry lives in `src/hooks/useSpellFilter.js` lines 5–41 (castingTime `default: matches = false` excludes everything) vs lines 59–64 (status's `===`-chain excludes nothing for unknown values).

### Suggested fix

Add enum-vocabulary clamping in `paramsToFilter` beside the existing `levelMax`/`name` clamps: validate `castingTime` against the SpellFilter option list, `class` against its option list, `status` against its option list, and `bookmarked` against `BOOKMARKED_FILTER_OPTIONS` vocabulary (plus the legacy `'Bookmarked'` normalization the lane already owns), falling back to `'All'` (or the lane default) for anything unknown — ideally with the option vocabularies exported from a shared module (`SpellFilter.jsx` / `bookmarkedFilter.js`) so the URL boundary and the form cannot drift. Lock with a co-located test in the `Spells.test.jsx` URL-param block (the existing "clamps ?levelMin=9&levelMax=0" tests are the pattern). A secondary hardening: make `filterSpells`' status branch fail closed like castingTime (exclude on unknown status) — but with URL clamping in place that becomes defense-in-depth only.

### Severity

Minor UX issue — not reachable through the UI (the selects can only produce valid values; only a hand-built or corrupted shared URL reaches it), and "Reset filters" recovers. But it is confirmed breakage of the URL-parity contract the codebase explicitly maintains for its other filter axes, it persists the divergent state into `localStorage`, and the three axes disagree with each other on the same garbage input — a shared/typo'd link would mislead the reader with no visible cause.

## Resolution

**Outcome: FIXED.** The original diagnosis was confirmed against the real code — the root cause was exactly the unvalidated enum pass-through in `paramsToFilter`, not a data problem (`public/data/` is untouched; the filter vocabulary is UI code, not synced data).

### What was actually wrong

`paramsToFilter` (`src/utils/filterUrl.js`) coerced `levelMin`/`levelMax` and clamped `name` at the URL boundary, but passed `castingTime`/`class`/`status`/`bookmarked` strings through untouched; `sanitizeFilter` (`src/utils/localStorage.js`) only type-checks (`typeof value !== defaultType`), so a bogus enum string passed both. The controlled `<select>` in `SpellFilter.jsx` (hardcoded option lists) then fell back to its first option ("All") for a non-matching value while the effective filter diverged:
- `castingTime`/`class`: `filterSpells` excludes everything for an unknown value → 0 cards + empty state blaming the filters, while every visible select read "All".
- `status`: the predicate's `===`-chain matched nothing for an unknown value → silent no-op (341 cards).
- `bookmarked`: `matchesBookmarkedFilter` treats any non-'All'/'false' value as "Bookmarked Only" → only bookmarked spells (0 with an empty bookmark list).
- The garbage persisted into the versioned `spellFilter` key on mount.

The three axes disagreed with each other on the same garbage input class — confirmed live before the fix (0 / 0 / 341 cards for `?castingTime=Bogus` / `?class=Bogus` / `?status=Bogus`, all selects displaying "All", `spellFilter` persisting the garbage).

### Fix (follows the file's existing URL-vs-UI parity discipline)

1. **`src/utils/spellFilterOptions.js` (NEW)** — shared enum-vocabulary module (`CASTING_TIME_OPTIONS`, `CLASS_OPTIONS`, `STATUS_OPTIONS`), mirroring the `bookmarkedFilter.js` shared-vocabulary pattern. One source of truth for both the form and the URL boundary.
2. **`src/utils/filterUrl.js`** — `paramsToFilter` now clamps each enum param beside the existing `levelMax`/`name` clamps via a small `clampEnumParam` helper: unknown values fall back to the lane default ('All'). `bookmarked` clamps against the `BOOKMARKED_FILTER_OPTIONS` values PLUS the legacy `'Bookmarked'` literal (which passes through so the lane's existing normalization to `'true'` stays reachable from a URL).
3. **`src/components/common/SpellFilter.jsx`** — the class/castingTime/status `<select>`s now render their `<option>` lists from the shared vocabulary arrays instead of hardcoded JSX, so the form and the URL boundary cannot drift. (The `src/components/spells/SpellFilter.jsx` file is a re-export shim — unchanged. The bookmarked axis already used the shared `BOOKMARKED_FILTER_OPTIONS` via `SelectFilter` — unchanged.)

Dual-ruleset check: `paramsToFilter` is version-agnostic (the spells lane calls it for both 5e and 2024; the versioned key is applied by the lane), and no 2024 sibling filter form duplicates these vocabularies — one fix covers both versions, verified live under `ruleVersion=2024`.

The predicate's status `===`-chain asymmetry was left as-is: with URL clamping in place it is unreachable from the URL, and changing `filterSpells`' semantics was out of scope (the bug file lists it as optional defense-in-depth only).

### Tests (regression locks)

- `src/utils/filterUrl.test.js` — new "paramsToFilter — enum-vocabulary clamp" block (7 tests): each bogus axis → 'All'; all four bogus axes together → the exact default filter; every shared-vocabulary value passes through (drift lock); legacy 'Bookmarked' passes through; clamped round-trip is stable.
- `src/components/spells/Spells.test.jsx` — new "Spells — URL enum-vocabulary clamp parity" block (6 tests), mirroring the existing level-range clamp block: bogus castingTime/class/status/bookmarked → select shows 'All', cards render (pre-fix: 0 cards), clamped filter persists; valid `?castingTime=Action` control passes through; 2024 key variant.
- `src/components/common/SpellFilter.test.jsx` — new "shared enum vocabulary" block (3 tests): each select's options equal the shared arrays exactly.

### Verification

- **Live repro re-run** (Playwright, fresh isolated partition, 5e): `?castingTime=Bogus` → **341 cards**, select value 'All' (selectedIndex 0), `spellFilter` persisted `{"castingTime":"All",…}` — display, effective filter, and persisted key now agree. Same for `?class=Bogus`, `?status=Bogus`, `?bookmarked=Bogus`, and all four combined (341 cards, everything 'All'). Controls: `?castingTime=Action` → 256 cards + select 'Action' + persisted 'Action'; `?class=Wizard` → 209 cards.
- **2024 lane**: `?castingTime=Bogus` under ruleVersion 2024 → 394 cards, select 'All', persisted to `spellFilter2024`; the 5e key untouched.
- **Adjacent behavior**: UI-driven select change (`castingTime` → Action) → 256 cards, persisted 'Action' (UI/URL parity); cold deep link `?index=fire-bolt&castingTime=Bogus` → fire-bolt expands with NO hidden-notice (the clamp makes the target visible); Reset from `?castingTime=Action&name=zzqx` → URL params stripped, defaults restored, 341 cards.
- **Tests**: `npx vitest run src/utils/filterUrl.test.js src/components/common/SpellFilter.test.jsx src/components/spells/Spells.test.jsx src/hooks/useSpellFilter.test.js` → 152 passed. Touched-area sweep `src/utils/ src/components/spells/ src/components/common/SpellFilter.test.jsx` → **506 passed (27 files)**, 0 failures, no pre-existing failures encountered.
- **Lint**: `npm run lint` → zero errors, zero warnings.
- **Cleanup**: every localStorage key created/changed during verification (`spellFilter`, `spellFilter2024`, `ruleVersion`, `theme`) was removed from the isolated partition and the tab closed; `git status --porcelain public/data/` is empty.

### Files changed

- `src/utils/spellFilterOptions.js` (new)
- `src/utils/filterUrl.js`
- `src/utils/filterUrl.test.js`
- `src/components/common/SpellFilter.jsx`
- `src/components/common/SpellFilter.test.jsx`
- `src/components/spells/Spells.test.jsx`