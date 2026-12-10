# bug-feats-cross-version-deeplink-silent-noop

### Summary
`/rules/feats` reads `?index=` deep links and serves version-scoped data (35 of the 71 2024 feats and 6 of the 42 5e feats exist in only one version), but a deep link whose target lives in the *other* rule version renders zero feedback — no card, no notice, no console output. The spells and equipment lanes handle this exact scenario with `VersionGatedContentNotice` + a "Switch to `<version>`" action (commit `de006d2`); feats is the only version-scoped `?index=` lane without it.

### Steps to reproduce
1. Start with rule version 5e (fresh profile, or `localStorage.ruleVersion = '5e'` + full reload).
2. Navigate to `http://localhost:5173/dnd-tools/rules/feats?index=boon-of-fate` (`boon-of-fate` is a 2024-only feat).
3. Reverse direction: set rule version 2024, navigate to `http://localhost:5173/dnd-tools/rules/feats?index=mobile` (`mobile` is a 5e-only feat).
4. In-lane control: with rule version 2024, navigate to `http://localhost:5173/dnd-tools/rules/feats?index=boon-of-fate` — the card expands and scrolls (in-version deep links work).
5. Cross-lane control: with rule version 5e, navigate to `http://localhost:5173/dnd-tools/equipment-items?index=potion-of-healing-2024` or `http://localhost:5173/dnd-tools/spells?index=arcane-vigor` — a `VersionGatedContentNotice` renders ("…is from the 2024 rules. The app is set to 5e…") with a "Switch to 2024" button that switches the version and expands + scrolls the target.

All steps verified live 2026-12-10 against the local dev server.

### Expected behavior
Parity with the spells/equipment lanes: a `VersionGatedContentNotice` naming the target and offering "Switch to 2024" / "Switch to 5e", because the app has established this as the expected behavior for version-gated `?index=` targets (`de006d2`). At minimum, some feedback that the target exists only in the other version.

### Actual behavior
Both directions are a silent no-op:
- 5e + `?index=boon-of-fate`: 42 5e feat cards render, no `.card.active`, no `.version-gated-content-notice`, no `.deep-link-hidden-notice`, zero console errors/warnings.
- 2024 + `?index=mobile`: 71 2024 feat cards render, same zero feedback.
- Controls behave as described above (in-lane expand+scroll works; spells/equipment show the notice).

### Likely location
Confident: `src/components/rules/Feats.jsx` never calls `useVersionGatedDeepLinkTarget` (`src/hooks/useVersionGatedDeepLinkTarget.js`) and never renders `src/components/common/VersionGatedContentNotice.jsx`. The hook is already generic (takes an `entity` param) and is wired in `src/components/spells/Spells.jsx`; `src/components/equipment-items/EquipmentItems.jsx` has an inline equivalent. Feats uses `useVersionedData('feats')`, so the sibling-version lookup path (`getVersionedDataConfig` + `fetchAndCache`) already works for feats data. Not an upstream data problem — the data is correct; the lane just lacks the notice wiring.

### Suggested fix
Mirror the Spells.jsx wiring in Feats.jsx: call `useVersionGatedDeepLinkTarget(shownCard, featsData, ruleVersion, 'feats')` and render `<VersionGatedContentNotice>` in place of the (currently missing) card area when it returns a cross-version hit, passing the target's name, `contentVersion`, `currentVersion`, and a switch handler that goes through the `RuleVersionContext` setter (same as the nav toggle). Note the two test mocks the hook needs (`useVersionedData` partial mock keeping `getVersionedDataConfig`, and `dataServiceCore.fetchAndCache`) — see the pitfalls entry added 2026-12-10 in `docs/test-setup-playbook.md`. While in the file, consider also adding the 2024 page heading (see improvement backlog — the 2024 feats page renders no `<h1>` at all).

### Severity
Minor UX issue. In-version deep links work; only externally shared/hand-built cross-version links are silently dropped, and the lane's own in-app clicks can never produce one. But the behavior contradicts the app's own established pattern for the identical scenario in two sibling lanes, and "silent" is the failure mode the notice system exists to eliminate.

## Resolution

**FIXED 2026-12-10.** Root cause confirmed exactly as guessed: `src/components/rules/Feats.jsx` never called `useVersionGatedDeepLinkTarget` nor rendered `VersionGatedContentNotice`. Data verified correct first (not upstream): all 42 5e feats and all 71 2024 feats carry `index`, and `slugify(name) === index` for every 2024 feat (0 mismatches), so the hook's index-based matching is consistent with the lane's slug-based 2024 expansion in both directions.

### Files changed
- `src/components/rules/Feats.jsx` — mirrored the Spells.jsx wiring (de006d2): imports `useVersionGatedDeepLinkTarget` + `VersionGatedContentNotice`; destructures `setRuleVersion` from `useRuleVersion()`; calls `useVersionGatedDeepLinkTarget(shownCard, featsData, ruleVersion, 'feats')` (unfiltered dataset, before the `featsLoading` early return, matching Spells' semantics); added `switchToContentVersion` (context setter + rAF `scrollIntoView`, identical to Spells.jsx); renders the notice between the page header/filter block and the card list (list still renders — same as both sibling lanes).
- `src/components/rules/Feats.test.jsx` — mock upgrade per playbook pitfall (full-replacement `useVersionedData` mock left `getVersionedDataConfig` undefined once the component imported the hook): `importOriginal` + spread, plus `vi.mock('../../data/dataServiceCore')` with inert `fetchAndCache` default. New describe `Feats — version-gated deep-link notice` (5 tests) mirroring `Spells.test.jsx`: 2024-only feat under 5e → notice wording + "Switch to 2024"; switch goes through the context setter (never a raw `ruleVersion` localStorage write); post-swap the notice is gone and the target card renders; symmetric 5e-only feat under 2024 → "5e rules" + "Switch to 5e"; no notice when the target is absent from both versions. The post-swap test uses unmount + fresh render (not rerender) because the real app REMOUNTS the routed subtree on a version change (`ErrorBoundaryCatcher key={ruleVersion}`) — a same-tree rerender would carry the 5e filter state (`{ name: '' }`, no `type` field) into the 2024 predicate, which filters out every card.

### Verification
- **Repro re-run live (Playwright, dev server)**: 5e + `?index=boon-of-fate` → notice "Boon Of Fate is from the 2024 rules. The app is set to 5e…" + "Switch to 2024" (42 cards still render, no hidden-notice); clicking it flips `ruleVersion` to 2024, notice disappears, `#boon-of-fate` expands and settles at `rect.top === 61` (stable across reads). Reverse: 2024 + `?index=mobile` → "Mobile is from the 5e rules…" + "Switch to 5e"; click → 5e, `#mobile` active at 61.
- **Adjacent behavior sanity**: in-version deep links unaffected (5e+`mobile` → 61, 2024+`boon-of-fate` → 61, no notices); plain loads render 42 cards + `<h1>Feats</h1>` (5e) / 71 cards (2024) with no notice; console 0 errors / 0 warnings; localStorage restored byte-identical to the pre-probe snapshot; `git status --porcelain public/data/` clean.
- **Tests**: `npx vitest run src/components/rules/Feats.test.jsx` → 19/19 pass. `npx vitest run src/components/rules/` → 38 files / 304 tests pass. `npm run lint` → zero errors, zero warnings.

### Notes
- The 2024-branch missing `<h1>` backlog item was deliberately NOT bundled (separate backlog entry, scope discipline) — `h1Count: 0` under 2024 re-confirmed during this run's repro.
- The optional "consider also" h1 suggestion and the DeepLinkHiddenNotice gap (2024 filter can hide an in-version target on this lane) remain open as separate concerns.