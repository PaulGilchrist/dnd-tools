# bug-monster-default-xp-cap-hides-cr30

### Summary
The monster-search default filter is internally inconsistent: `challengeRatingMax` defaults to 30 (in-scope) while `xpMax` defaults to 150,000 — which excludes exactly the six CR-30 monsters (all 155,000 XP). Filtering CR 30–30 therefore renders ZERO cards at ANY CR setting, the empty state offers no cause-explaining hint, and its "Reset filters" advice cannot resolve the case (Reset restores the same self-contradictory defaults).

### Steps to reproduce
1. Cold-load `http://localhost:5173/dnd-tools/monsters/search` in a fresh browser profile (default filter; no persisted `monsterFilter` key). The lane renders **630** cards, not the 636 in `public/data/monsters.json`.
2. In the Challenge Rating inputs, set minimum = 30 and maximum = 30 (numeric inputs, ids `challengeRatingMin` / `challengeRatingMax`).
3. Observe: 0 cards + the generic empty state "No monsters match your filters / Try broadening your search or resetting the filters." + a "Reset filters" button. No hint line (the only hint class is the inverted-range hint, `invertedRangeHint` in `MonsterSearch.jsx`).
4. Click "Reset filters" → defaults are restored (`xpMax` back to 150000) → CR 30 is no longer selected, so the user's intent is lost; re-entering CR 30/30 reproduces the zero-card state.
5. Control probe (proves the cause): type 155000 into the XP maximum input (`xpMax`) while CR 30/30 is set → exactly 6 cards appear: Archlich, Godzilla, Jormungandr, Tarrasque, Tiamat, Typhon (the complete CR-30 set per `monsters.json`).
6. Offline census confirms the excluded set: `node -e` over `public/data/monsters.json` — exactly 6 entries have `xp > 150000`, all CR 30 / 155,000 XP. The deep-link path also hits this: a cold `?index=tarrasque` under defaults renders the hidden-target notice (previously documented behavior).

### Expected behavior
Filtering monsters by challenge rating should surface the monsters at that rating. Either:
- the default `xpMax` should not exclude the CR-30 slice (the app's own deep-link Reveal path already treats 155,000 as the "guaranteed to uncover" cap — `MonsterSearch.jsx` `revealHiddenTarget` widens `xpMax` to `Math.max(default, target.xp)` and its comment explicitly acknowledges "six monsters carry 155,000 XP, above the default xpMax of 150,000"); or
- the empty state should carry a cause-explaining hint when the CR bounds are well-ranged but the XP cap excludes matches (parity with the inverted-range hint pattern); and/or the empty-state copy should not advise "resetting the filters" when Reset cannot resolve the case.

### Actual behavior
CR 30/30 → 0 cards, generic empty state, no hint, Reset does not resolve. The six CR-30 monsters (including Tarrasque and Tiamat — the two most iconic high-CR monsters in the game) are invisible by default and unreachable through the CR control at any setting unless the user independently discovers typing 155000 into the XP-maximum field. The default `challengeRatingMax: 30` asserts CR-30 is in scope while the default `xpMax: 150000` silently contradicts it for the same entities.

### Likely location
Confident (source-read):
- `src/hooks/useMonsterFilter.js` — `MONSTER_DEFAULT_FILTER.xpMax: 150000` (line 19) vs `challengeRatingMax: 30` (line 14). The 150000 value dates to the old `bf57914` commit ("Improving Monster Search") and predates/ignores the 155k-XP CR-30 entries; the Reveal path (`dd82d30`) later grew the 155000 widening as a targeted workaround.
- `src/components/monsters/MonsterSearch.jsx` — `resetFilters` (line 88, plain defaults) and `invertedRangeHint` (lines 27–37, the only hint class). `revealHiddenTarget` (lines 69–83) shows the intended "widen to cover" semantics.
- Data itself (`public/data/monsters.json`) is CORRECT — the six 155k-XP entries are valid; this is not an upstream data issue.

### Suggested fix
One-line alignment: raise `MONSTER_DEFAULT_FILTER.xpMax` to `155000` (the max XP present in the consolidated dataset — the same value the deep-link Reveal widening converges to), making the cold lane render all 636 monsters and the CR-30 slice reachable via its natural control. Check: (a) the hidden-deep-link notice logic (`useHiddenDeepLinkTarget`) — with the wider default, `?index=tarrasque` would no longer be hidden by defaults (notice simply won't fire; existing tests mock filters, verify they don't assert the 150000 default); (b) `MonsterSearch.hiddenDeepLink.test.jsx` expectations around `xpMax: 155000`; (c) any snapshot/count assertions expecting 630 cold cards. If the narrower default is a deliberate product choice instead, the fallback fix is a new hint class in `invertedRangeHint` (or a sibling) firing when CR bounds are well-ranged but `xpMax < max(dataset xp)` — plus softening the empty-state "resetting" advice.

### Severity
Broken feature (partial). The CR filter axis cannot surface the CR-30 slice at any CR setting — the app's own default CR-max (30) asserts that slice is in scope while the default XP cap silently excludes it; the empty state's guidance is unresolvable for the case. Not data integrity (data is correct) and more than cosmetic: two of the dataset's most-searched monsters (Tarrasque, Tiamat) are unreachable by their natural control. The fix is a one-line default alignment.

## Resolution

**Outcome: FIXED (2026-12-11).**

### What was actually wrong
The "Likely location" was confirmed on all counts. Live repro in a fresh isolatedContext partition reproduced every step exactly: cold `/monsters/search` rendered **630** cards with the mount-written `monsterFilter` carrying `xpMax: 150000` + `challengeRatingMax: 30`; CR 30/30 → **0 cards** + the generic empty state with NO hint; "Reset filters" restored the same self-contradictory defaults (CR intent lost); the control probe (xpMax 155000 with CR 30/30) surfaced exactly the six CR-30 monsters (Archlich, Godzilla, Jormungandr, Tarrasque, Tiamat, Typhon); and a cold `?index=tarrasque` rendered the hidden-target notice. Offline census over `public/data/monsters.json` (script-derived): 636 entries, exactly 6 with `xp > 150000` — all `challenge_rating: "30"`, all 155,000 XP; dataset max XP = 155,000. Data is CORRECT — not upstream.

The "one-line alignment" guess was correct but INCOMPLETE — two more sites hardcoded the same 150,000 cap and had to move with it:
1. `showMonster`'s `''` cleared-input sentinel (`filter.xpMax === '' ? 150000 : …`) — a user clearing the XP-max field would re-hide the CR-30 slice through the very path the sentinel documents as "the default".
2. `Monster2024FilterControls`' XP inputs declared `max="150000"` — the new default value (155000) would have rendered inside an input whose own max attribute calls it invalid, and users could not type the default without a validation warning.

### Fix
- `src/hooks/useMonsterFilter.js` — `MONSTER_DEFAULT_FILTER.xpMax` 150000 → **155000** (the consolidated dataset's max XP), with a comment tying the constant to the CR axis and the drift-lock test; the `''` sentinel in `showMonster` maps to the same 155000.
- `src/components/2024/monsters/Monster2024FilterControls.jsx` — both XP inputs' `max` attribute 150000 → 155000; the `''`-sentinel comment updated. (Dual-ruleset check: monster search is version-agnostic — `MonsterSearch` + `Monster2024FilterControls` are the ONLY monster filter surface, shared by both rule versions; no sibling default exists.)
- `src/components/monsters/MonsterSearch.jsx` — `revealHiddenTarget` comment corrected (the widening logic is unchanged and still correct: defense-in-depth for any future target above the defaults; the old comment's "default xpMax of 150,000" rationale is obsolete).

Persisted-state note (by design, no migration added): a pre-fix `monsterFilter` (xpMax: 150000) survives `sanitizeFilter` as valid user state — existing sessions converge via Reset or the Reveal path (which widens automatically); cold boots get the new default.

### Files changed
- `src/hooks/useMonsterFilter.js` (fix — default + `''` sentinel)
- `src/components/2024/monsters/Monster2024FilterControls.jsx` (fix — input `max` attributes + comment)
- `src/components/monsters/MonsterSearch.jsx` (comment only)
- `src/hooks/useMonsterFilter.defaultXpCap.test.js` (NEW — 4 regression tests: default xpMax covers the CR-30 monsters; CR 30–30 surfaces the slice with adjacent CRs still excluded; **data drift lock** — every `monsters.json` entry passes the default filter + cap ≥ dataset max XP/CR invariants; bug-census lock — exactly six entries above the old cap, all CR "30"/155,000 XP)
- `src/hooks/useMonsterFilter.test.js` (default assertion 155000; `''`-sentinel test renamed/strengthened — a cleared XP-max field no longer re-hides a 155,000-XP monster)
- `src/components/monsters/MonsterSearch.hiddenDeepLink.test.jsx` (NEW fix-lock test: cold `?index=tarrasque` under defaults renders directly, no notice; widening test re-targeted to a hypothetical 200,000-XP monster so the guaranteed-uncover Reveal path stays exercised; reveal-reset persisted assertion 155000; mock comments corrected)
- `docs/test-setup-playbook.md` (two stale 630-card claims corrected: the print-audit MONSTER-LANE ADAPTATION note and the "Default monsterFilter EXCLUDES high-XP monsters" entry — the cold-default lane now renders 636; the xpMax-widening probe recipe is obsolete)

### Verification
- **Drift lock negative-verified**: temporarily reverting the default to 150000 fails all 4 new tests; restoring 155000 passes 4/4.
- **Live re-run (Playwright, fresh isolatedContext cold boot)**: cold lane renders **636** cards (xpMax input + both `max` attributes = 155000, Tarrasque/Tiamat visible); CR 30/30 → **exactly 6 cards** (the complete CR-30 set — the natural control works); cold `?index=tarrasque` renders the card **directly** (`.card.active`, NO notice — adjacent behavior (a) confirmed); a genuinely filter-hidden target (seeded `name: 'zzqx-no-match'`) STILL gets the DeepLinkHiddenNotice + Reveal with the empty state suppressed, and Reveal resets + expands correctly; zero-match → empty state → "Reset filters" → 636 cards + defaults persisted (`xpMax: 155000`); spells lane unaffected (341 cards); console clean (0 errors, 0 warnings).
- **Tests**: new regression file 4/4; all 32 test files in the touched folders (`src/hooks/`, `src/components/monsters/`, `src/components/2024/monsters/`) 423/423 passed; `npm run lint` clean (0 errors, 0 warnings).
- **Hygiene**: both probe partitions were named isolatedContexts (`bugfix-xpcap-repro`, `bugfix-xpcap-verify`; keys `theme` + `monsterFilter` written by the app on mount) — closing the tabs discarded the partitions exactly; the persistent profile was never touched; `git status --porcelain public/data/` empty.