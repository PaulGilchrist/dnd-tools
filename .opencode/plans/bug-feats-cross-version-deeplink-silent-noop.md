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