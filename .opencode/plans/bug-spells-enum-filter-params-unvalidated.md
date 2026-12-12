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