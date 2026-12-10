# bug: races lane missing VersionGatedContentNotice — cross-version deep links silent-no-op

### Summary
The races lane never wires `useVersionGatedDeepLinkTarget` / `VersionGatedContentNotice`, so a deep link to a race that exists only in the SIBLING rule version (`?index=half-elf` under 2024, `?index=aasimar` under 5e) silently does nothing — while spells, equipment, and feats (since `1b9cbca`) all render the version-gated notice with a "Switch to …" action for the identical input class.

### Steps to reproduce
1. Dev server. With rule version **2024**, navigate to `http://localhost:5173/dnd-tools/rules/races?index=half-elf` (Half-Elf exists only in 5e — 2024 data: Aasimar, Dragonborn, Dwarf, Elf, Gnome, Goliath, Halfling, Human, Orc, Tiefling).
2. Observe: no card expands, no notice of any kind.
3. Switch to **5e**, navigate to `http://localhost:5173/dnd-tools/rules/races?index=aasimar` (Aasimar exists only in 2024). Same silent no-op.
4. CONTROLS:
   - `http://localhost:5173/dnd-tools/rules/feats?index=boon-of-fate` under 5e → renders VersionGatedContentNotice + "Switch to 2024" (same input class, wired lane — verified live 2026-12-10).
   - `/dnd-tools/rules/races?index=dragonborn` under 2024 → expands + scrolls to top 61 (in-version deep links work; the gap is cross-version only).
   - `/dnd-tools/rules/races?index=HALF-ELF` under 5e → expands + scrolls (case-insensitive matching fixed by `bc3084b`; in-version target works).

### Expected behavior
Parity with the feats/spells/equipment pattern (`1b9cbca`): VersionGatedContentNotice — "Half-Elf is from the 5e rules. The app is set to 2024…" — with a "Switch to 5e" button; after switching, the target expands and scrolls to the 61px offset.

### Actual behavior
Zero observable delta: `activeCard: null`, no `.version-gated-content-notice`, no `.deep-link-hidden-notice`, 10 cards render normally. Verified in BOTH directions (half-elf under 2024; aasimar under 5e). Console clean — nothing even attempts the lookup.

### Likely location
CONFIDENT: `src/components/rules/Races.jsx` has zero imports/uses of `useVersionGatedDeepLinkTarget` or `VersionGatedContentNotice` (grep-verified), while `src/components/rules/Feats.jsx` wires both (lines 4, 12, 63, 139 — `useVersionGatedDeepLinkTarget(shownCard, featsData, ruleVersion, 'feats')` + notice render). INVESTIGATION NEEDED for the fix: the hook's sibling-version lookup must match race entries on BOTH keying schemes — 5e races have an `index` field, but 2024 races have none and key on `slugifyRaceName(name)` (Races.jsx:30). If the hook matches only on `index`, it needs a lane-aware matcher (or Races.jsx passes a normalized key list). The hook lives at `src/hooks/useVersionGatedDeepLinkTarget.js`.

NOTE — supersedes part of the old "Blocked" framing: run 3 recorded this as "can never resolve — upstream should add `index` to `2024/races.json`". That is no longer the accurate blocker: with `bc3084b`'s slug matching, same-named races resolve across versions (`?index=elf` works under 2024), and the separable app-side gap is this missing notice wiring. Upstream data would still help for exotic mismatches, but the 5e `races.json` already carries `index` values the sibling lookup can match.

### Suggested fix
Mirror the Feats.jsx wiring in Races.jsx: call `useVersionGatedDeepLinkTarget(shownCard, <version-appropriate race data>, ruleVersion, 'races')` and render `VersionGatedContentNotice` when the target resolves only in the sibling version. First check `useVersionGatedDeepLinkTarget.js`'s matching logic against 2024's name-slug keying; extend it (or pre-normalize the race list passed in) so `half-elf` matches the 5e entry and `aasimar` matches the 2024 entry. Add the two-mock test pattern from the playbook pitfall (useVersionedData partial-mock + dataServiceCore fetchAndCache mock) as used in Feats.test.jsx.

### Severity
Minor UX issue — affects only deep links/Bookmarks pointing at sibling-version-only races; normal navigation and in-version deep links are unaffected, and the content remains reachable by toggling the version. Rated as a shipped-pattern parity gap rather than cosmetic because the identical feats case was previously filed and fixed as breakage (`1b9cbca`), and the silent failure gives users no signal that the target exists one toggle away.