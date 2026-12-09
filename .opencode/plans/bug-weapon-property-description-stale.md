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