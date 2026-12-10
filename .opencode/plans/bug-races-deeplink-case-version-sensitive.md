# bug-races-deeplink-case-version-sensitive

### Summary
`/rules/races` deep links (`?index=`) resolve case-sensitively and version-sensitively on both rule versions, so (a) a lowercase index — the app-wide deep-link convention and the lane's own DOM card id under 2024 — silently fails under 2024, and (b) the `?index=` value the 2024 lane itself writes on click (`?index=Dragonborn`, the raw display name) silently fails under 5e, including after a live rule-version toggle where the target race exists in both versions.

### Steps to reproduce
1. Fresh profile or `localStorage.ruleVersion='2024'` + full reload. Navigate to `http://localhost:5173/dnd-tools/rules/races?index=aasimar` (lowercase — the slug the 2024 card's own DOM `id` carries).
2. Observe: 10 race cards render, none expanded (`document.querySelector('.card.active')` is null), no notice, no scroll, zero console output — the target `Aasimar` exists and is reachable by click.
3. Control A (exact case works): `http://localhost:5173/dnd-tools/rules/races?index=Aasimar` under 2024 → card expands, `rect.top === 61`.
4. Control B (lowercase works under 5e): switch to 5e, `http://localhost:5173/dnd-tools/rules/races?index=dragonborn` → expands, top 61.
5. App-generated-URL failure: under 2024, click the Dragonborn card header — the app writes `?index=Dragonborn` (title case, from `race.name`). Now click the nav **5e** version button (live toggle, no reload) while still on that URL. The list swaps to the 5e races (Dragonborn exists in both), but nothing expands and the page does not scroll (`activeId: null`, `scrollY: 0`) — even though `?index=dragonborn` (step 4) expands it.
6. Also verified: cold-load `?index=Dragonborn` under 5e → no expansion (5e branch matches `r.index === shownCard`; `'dragonborn' !== 'Dragonborn'`).

All steps verified live 2026-12-10 against the local dev server.

### Expected behavior
Deep-link resolution should be case-insensitive and stable across the version toggle for races present in both versions, matching (a) the app-wide lowercase-hyphenated index convention used by spells/monsters/magic-items/equipment, (b) the sibling 2024 feats lane, which slugifies BOTH sides (`normaliseIndexParam` + `slugify(feat.name)` in `src/components/rules/Feats.jsx`), and (c) the 2024 races lane's own DOM ids, which are slugified lowercase (`id="aasimar"`). An app-generated URL should round-trip: toggling versions (or reloading) with `?index=Dragonborn` should re-expand the same race.

### Actual behavior
Silent no-op in both mismatch directions (lowercase-under-2024, title-case-under-5e). No notice of any kind, no console output.

### Likely location
Confident: `src/components/rules/Races.jsx` — the deep-link effect and the `expand` prop compare `shownCard` against `r.name` (2024) or `r.index` (5e) with raw string equality, while `shownCard` is only whitespace-normalized (`.replace(/[\s+]/g, '-')`). The 2024 card id comes from `slugifyRaceName(race.name)` (`src/components/2024/rules/races/RaceItem2024.jsx`, util in `src/utils/raceUtils.js`), and `src/utils/slug.js` already exports `slugify`/`normaliseIndexParam` used by Feats.jsx for exactly this problem. Not an upstream data issue for the case bug (though the known "2024 races lack an `index` field" upstream gap remains separate — cross-version links like `?index=half-elf` under 2024 can never resolve until upstream adds indices).

### Suggested fix
Mirror Feats.jsx: compute `const shownSlug = normaliseIndexParam(searchParams.get('index') || '')` and compare against `slugifyRaceName(race.name)` (2024) / `slugify(race.index)` (5e) in both the scroll effect and the `expand` prop; make `expandCard`/`scrollIntoView` target the slug consistently (note the 2024 wrapper div currently carries the raw name as its id while the inner card carries the slug — consider dropping the wrapper id, per the duplicate-id cleanup pattern in `d83b305`, since the 5e branch currently duplicates `id` between wrapper and card 10×).

### Severity
Minor UX issue. All content remains reachable by clicking; only deep links / shared URLs / post-toggle state fail, and they fail silently. But the failure breaks the app's own shareable-link convention and round-trips an app-generated URL, which is the exact class of defect the deep-link system exists to prevent.