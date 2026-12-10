# Bug: 2024 Feats lane renders a silent empty list on genuine zero-match (EmptyFilterState not wired)

### Summary
The 2024 feats lane (`/rules/feats` under rule version 2024) has a persisted name/type/repeatable/minLevel/abilityScore filter, but unlike the four parity-fixed filter lanes it renders NO empty state on a genuine zero-match: the card list silently disappears with no message, no "Reset filters" button, and no console/network error. The user is left looking at a bare filter form over nothing.

### Steps to reproduce
1. Dev server; rule version 2024 (nav toggle or `localStorage.setItem('ruleVersion','2024')` + reload).
2. Open `http://localhost:5173/dnd-tools/rules/feats`.
3. Type `zzzq` into the Feats "Name" filter input (`#name`).
4. Observe the list area below the filter form.

### Expected behavior
Same UX as spells/monsters/magic-items/equipment since the empty-state-parity commit (`e915513`): a `StateMessage type="empty"` reading "No feats match your filters" + "Try broadening your search or resetting the filters." with a working "Reset filters" button (`EmptyFilterState`, `src/components/common/EmptyFilterState.jsx`).

### Actual behavior
- Cards: 0. `emptyState` regex over body text: false. Reset button: absent. No alert. No console errors.
- The `.main-content` tail ends at the filter form's last option ("Charisma") — nothing renders where the list would be.
- Reachable with ordinary values too: a persisted `featFilter2024` of `{name:"All",...}` (observed in a real localStorage snapshot from a prior session) also renders 0 cards silently — "All" is not a wildcard for the name filter, it substring-matches nothing.

### Likely location
Confident: `src/components/rules/Feats.jsx` (the 2024 filter path) never imports/renders `EmptyFilterState`. Grep confirms `EmptyFilterState` is wired only in `Spells.jsx`, `MonsterSearch.jsx`, `MagicItems.jsx`, `EquipmentItems.jsx`. The parity commit's scope was those four lanes; feats was missed. (The 5e feats path has no filter UI, so zero-match is unreachable there — the gap is 2024-only.)

### Suggested fix
Mirror the monsters/equipment rendering split: in `Feats.jsx`, after the loading branch, render `<EmptyFilterState subject="feats" onReset={resetToDefaults} />` when the filtered list is empty. The lane's filter state already persists via its filter-change effect (same pattern as monsters), so `setFilter(defaults)` alone should suffice for the reset — verify the mount-time save rewrites the key. Add the standard id-uniqueness/empty-state tests per the playbook's "Filter-empty-state lane pattern" recipe.

### Severity
Minor UX issue — silent failure instead of feedback, exactly the class `e888c5c`/`e915513` were filed for; no data integrity risk. Consistency gap with the established four-lane empty-state contract.