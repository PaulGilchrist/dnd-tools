# Bug: 2024 spells render "Concentration, Concentration, …" duplicated Duration (164 spells affected)

### Summary
On the 2024 ruleset, spell cards whose `duration` string already begins with "Concentration" AND whose `concentration` flag is true render the word twice: "Duration: Concentration, Concentration, up to 1 hour". The 5e dataset never triggers this (its durations omit the prefix), so the bug is 2024-only and affects 164 spells.

### Steps to reproduce
1. Set rule version to **2024** (nav toggle).
2. Open `http://localhost:5173/dnd-tools/spells?index=alter-self`.
3. Observe the expanded card: **Duration: Concentration, Concentration, up to 1 hour**.
4. Same with `?index=wall-of-fire`: "Duration: Concentration, Concentration, up to 1 minute".
5. Cross-check data: `public/data/2024/spells.json` — `alter-self` has `concentration: true` and `duration: "Concentration, up to 1 hour"` (prefix already in the string). `public/data/spells.json` (5e) has zero spells where both hold.

### Expected behavior
Duration renders once: "Concentration, up to 1 hour".

### Actual behavior
"Concentration, " is printed by the component when the flag is set, then the data's own "Concentration, …" prefix follows — duplication for 164/394 2024 spells.

### Likely location
- Render: `src/components/common/SpellDetails.jsx` lines 116–118 — `{spell.concentration && <span>Concentration,&nbsp;</span>}{spell.duration}`.
- Normalization gap: `src/components/adapters/spellAdapters.js` (lines 23 and 69) passes `duration` through untouched for both versions; this is the natural place to strip a leading "Concentration, " from the data string (or to derive the flag and drop the prefix).
- **Upstream data convention mismatch — belongs in dnd-campaign-suite (or handled app-side)**: the 2024 dataset encodes concentration BOTH in the boolean flag and in the duration text, while the 5e dataset encodes it only in the flag. One of the two conventions should win; since `public/data/` is synced one-way, patching the JSON here would be overwritten by the next `npm run sync-data`.

### Suggested fix
Preferred app-side fix (works regardless of upstream): in `spellAdapters.js`, when normalizing, strip a leading `/^concentration,?\s*/i` from `duration` when `concentration === true` (keeping the component's single source of truth for the prefix). Alternatively normalize upstream in dnd-campaign-suite so 2024 durations match the 5e convention. Confirm with `npm run sync-data:check` / upstream maintainers which convention is intended before changing either side.

### Severity
Minor UX issue — cosmetic text duplication on the majority (42%) of 2024 concentration spells; no functional impact, but visible on every expanded 2024 spell card and erodes trust in the data.