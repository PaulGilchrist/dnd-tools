# Bug: Weapon property description panel is empty until page reload (mount-only state)

### Summary
On `/equipment-items`, selecting Category=Weapon + a Property filter shows the panel header ("Weapon Property - Finesse") but NO description text — until the page is reloaded, after which the same persisted filter renders the full description. The description is computed once in a mount-only `useState` initializer and never recomputed when the filter changes.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/equipment-items` (fresh load, filters at defaults).
2. Set **Category = Weapon**, then **Property = Finesse**.
3. Observe the panel under the filter form: it shows "Weapon Property - Finesse" and then nothing — the description body is empty. (Observed `innerText === "Weapon Property - Finesse\n"`.)
4. Reload the page (`F5`). The filter persists from localStorage, and now the panel shows the full description: "When making an attack with a finesse weapon, you use your choice of your Strength or Dexterity modifier…".
5. The in-session vs post-reload difference isolates the cause: same data, same filter — only the component's mount timing differs.

### Expected behavior
Selecting a property filter immediately shows that property's description (as a reload does).

### Actual behavior
Description is blank for the entire session in which the filter was changed; only a cold load with the filter already saved renders it.

### Likely location
Confident: `src/components/equipment-items/WeaponPropertyDescription.jsx` — the description is captured in `useState(() => …)` (lines 4–9), which runs only on mount. The component is mounted once per page load (it returns `null` until category/property qualify), so any later filter change re-renders the header (props) but keeps the stale empty state. Data itself is fine: `public/data/weapon-properties.json` has full descriptions (e.g. `finesse`).

### Suggested fix
Compute during render or memoize on the inputs instead of freezing at mount:

```jsx
const description = useMemo(() => {
    if (category === 'Weapon' && property !== 'All') {
        return getWeaponPropertyDescription(property);
    }
    return '';
}, [category, property, getWeaponPropertyDescription]);
```

(`getWeaponPropertyDescription` from `EquipmentItems.jsx` is re-created each render, so wrap it in `useCallback` there or drop it from the deps.)

### Severity
Minor UX issue — visible dead zone in a shipped feature (the property-description affordance), silently empty for the common in-session interaction path; self-heals on reload, which makes it confusing rather than fatal.

## Resolution

**FIXED — 2026-12-09.**

### What was actually wrong
The bug file's diagnosis was confirmed exactly: `src/components/equipment-items/WeaponPropertyDescription.jsx` captured the description in a mount-only `useState(() => …)` initializer. The component stays mounted across filter changes (it returns `null` when not qualified, but React keeps state), so in-session filter changes re-rendered the header from props while the description stayed frozen at the mount-time value (empty string, since the page mounts with Category=All/Property=All defaults). Introduced by refactor commit `65e878a` ("Break down EquipmentItems into smaller components"), which created the component with the `useState` pattern. Data was fine (`public/data/weapon-properties.json`, `finesse` entry, plain-text descriptions) — not upstream.

### Fix
- `src/components/equipment-items/WeaponPropertyDescription.jsx` — removed the `useState` entirely; the description is now computed during render (`const description = getWeaponPropertyDescription(property)`), after the early-return guard. No `useMemo`: the lookup is a `find` over an 11-entry array, and `getWeaponPropertyDescription` is re-created each render by the parent, so a memo would be ineffective anyway (as the bug file itself noted).
- Dual-ruleset check: none needed — `useWeaponProperties` always loads the un-versioned 5e `weapon-properties.json` (no `2024/weapon-properties.json` exists) and `WeaponPropertyDescription` has exactly one consumer (`EquipmentItems.jsx`), shared by both rule versions.
- New regression test: `src/components/equipment-items/WeaponPropertyDescription.propChange.test.jsx` (disambiguated suffix per `<File>.<descriptor>.test.jsx` convention). 4 tests: defaults→Weapon+Finesse in-session shows description immediately (locks the exact bug), property switch updates description, reset-to-All hides panel, category-away-from-Weapon hides panel. Verified the first two FAIL against the old `useState` implementation and PASS with the fix.

### Verification
- **Live repro re-run (Playwright, `/dnd-tools/equipment-items`, filter reset to defaults, fresh load):** Category=Weapon → Property=Finesse, **no reload** → panel `innerText` = "Weapon Property - Finesse\nWhen making an attack with a finesse weapon, you use your choice of your Strength or Dexterity modifier for the attack and damage rolls. You must use the same modifier for both rolls." — matches the post-reload value byte-for-byte. Pre-fix the same steps yielded `"Weapon Property - Finesse\n"` (reproduced first, both in-session and post-reload states).
- Sanity: Finesse→Heavy in-session swaps description; Property=All and Category≠Weapon hide the panel; reload path unchanged; zero console errors.
- Tests: `WeaponPropertyDescription.propChange.test.jsx` 4/4 pass; full `src/components/equipment-items/` folder 7 files / 195 tests pass; `npm run lint` zero errors, zero warnings.
- localStorage: only `equipmentItemsFilter` was touched; restored to its exact original value. `git status --porcelain public/data/` clean.

### Adjacent artifact found (NOT fixed here — separate cosmetic issue, noted for backlog)
`EquipmentFilterForm.jsx` (lines ~128-133) renders a second, header-only `<div className="weapon-property-description">` — a leftover from the same `65e878a` refactor (the original single block in `EquipmentItems.jsx` had header + description; the description logic moved to the new component while a trimmed header-only copy stayed in the form, and the CSS-class-rename commit `882c334` only renamed the component's class). Result: when a property is selected the user sees the bold header TWICE (bare copy from the form + bordered panel below). Its presence is locked by `EquipmentFilterForm.test.jsx` ("weapon property description is shown when category is Weapon…"), so removing it is a product decision, not a mechanical fix — left in place; added to the app-exploration backlog.