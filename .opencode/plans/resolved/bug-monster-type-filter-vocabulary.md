# bug-monster-type-filter-vocabulary

### Summary
The monster-search Type filter's hardcoded option list (14 options) does not cover the dataset's full type vocabulary: 19 of 636 monsters carry type values no option can ever match — `Swarm` (11), `swarm of Tiny beasts` (6), `humanoid (any race)` (1), `humanoid (thri-kreen)` (1) — so those monsters are unreachable through the Type axis (same class as the fixed magic-items Type-filter vocabulary bug).

### Steps to reproduce
1. Navigate to `http://localhost:5173/dnd-tools/monsters/search` (either rule version — monsters are a single consolidated dataset, version-agnostic).
2. Open the Type dropdown: options are All, Aberration, Beast, Celestial, Construct, Dragon, Elemental, Fey, Fiend, Giant, Humanoid, Monstrosity, Ooze, Plant, Undead. There is no Swarm option (verified live from the rendered `<select name="type">`).
3. Type `swarm` in the Name filter → **17 cards** (Swarm of Bats, Swarm of Beetles, …, Swarm of Wasps) — the monsters exist and render under All. Clear the name filter.
4. Select Type = Beast → **102 cards**, and none of the 17 swarm cards appear (their `type` is `Swarm` / `swarm of Tiny beasts`, not `Beast`). There is no option that selects them.
5. Select Type = Humanoid → **79 cards**. The dataset carries 81 humanoid-family monsters: `Bard` (`humanoid (any race)`) and `Thri-Kreen` (`humanoid (thri-kreen)`) are excluded because the predicate is exact-match (case-insensitive) and the parenthesized strings never equal `humanoid`. Verified live: neither card title appears under Type = Humanoid; both are findable via name search under All.
6. Data ground truth (`public/data/monsters.json`, 636 monsters): type-string census includes lowercase/title-case pairs the case-insensitive predicate absorbs correctly (e.g. `humanoid` 35 + `Humanoid` 44 = 79), PLUS four values no option matches: `Swarm` ×11, `swarm of Tiny beasts` ×6, `humanoid (any race)` ×1, `humanoid (thri-kreen)` ×1 = 19 unreachable (3.0% of the dataset). All 14 offered options match ≥1 monster (no dead options this time — unlike the magic-items `Artifact` case).

### Expected behavior
Every `type` value present in the dataset should be selectable through the Type filter (or the filter should explain why a subset is unfilterable) — the criterion applied when `bug-magic-items-type-filter-vocabulary` was fixed (resolved 2026-12-10): a data-provenance regression test asserting dropdown option values ↔ unique data type values.

### Actual behavior
- 19 of 636 monsters (all 17 swarm-typed + Bard + Thri-Kreen) can never be selected via Type — they only appear under `All` or via name search.
- A user filtering Type = Swarm-equivalent (e.g. wanting "show me all swarms") gets no affordance: the option does not exist, and picking the closest option (Beast) silently excludes them with no feedback.
- Live-verified counts: name=swarm → 17; Type=Beast → 102 with zero swarm titles; Type=Humanoid → 79 without Bard/Thri-Kreen.

### Likely location
Two facets, split ownership:
1. **App-side (confident)**: `src/components/2024/monsters/Monster2024FilterControls.jsx` lines 16–32 — `TYPE_OPTIONS` is hardcoded and drifted from `monsters.json` (no Swarm option). The predicate in `src/hooks/useMonsterFilter.js` line 97 (`monster.type.toLowerCase() !== filter.type.toLowerCase()`, exact case-insensitive equality) is fine — it correctly absorbs the lowercase/title-case duplicates, it just cannot match modified strings.
2. **Upstream data fix — belongs in dnd-campaign-suite, and per the owner rule (2026-12-11, `.opencode/plans/README.md` decisions log) MUST be resolved through the full loop**: normalize in dnd-campaign-suite's `public/data/monsters.json` → commit there → `npm run sync-data` → commit the synced result in dnd-tools. "File and mark upstream" is a routing step, not a terminal state. The data vocabulary itself is inconsistent for these 19 monsters — `Swarm` vs `swarm of Tiny beasts` are two spellings of one concept (even adding a `Swarm` option would cover only 11 of 17), and `humanoid (any race)` / `humanoid (thri-kreen)` carry parenthetical qualifiers that no exact-match filter can express.
   **Cross-app consequences to weigh before choosing normalization targets** (verified live 2026-12-11): `type` renders RAW in stat blocks in BOTH apps (dnd-tools `src/components/common/MonsterCard.jsx:104` — `{monster.size} {monster.type.toLowerCase()}`; campaign-suite `src/components/handouts/MonsterStatCard.jsx:91`), so normalization changes displayed text (e.g. "large swarm of Tiny beasts" → "large swarm"; "medium humanoid (any race)" → "medium humanoid"). campaign-suite's `PolymorphSelectionModal.jsx` filters on exact lowercased type strings (wild-shape `=== 'beast'` line 60; spell exclude-list lines 64–65) — clean values could shift eligibility/exclusion edge cases there (e.g. the 6 `swarm of Tiny beasts` monsters would newly match an exclude entry of `swarm`). Normalization targets are a content decision (owner), not mechanical.

### Suggested fix

Follow the owner rule (2026-12-11): resolve the upstream facet through the full loop, then the app-side fix with the magic-items pattern.

1. **Upstream (required, dnd-campaign-suite)**: owner picks the normalization targets — at minimum merge `swarm of Tiny beasts` ×6 into `Swarm`; decide whether `humanoid (any race)` (`bard`) / `humanoid (thri-kreen)` (`thri-kreen`) become `Humanoid` (losing the raw-display qualifier in both apps) or KEEP their qualifiers and get handled app-side instead (step 3 alternative). Apply to dnd-campaign-suite's `public/data/monsters.json` and commit there (precedent: `d7d41919e` conditions-2024-exhaustion-typos, driven by a dnd-tools QA bug file).
2. **Sync + commit here**: `npm run sync-data` in dnd-tools → `npm run sync-data:check` reports drift=0 → commit the synced `public/data/monsters.json`.
3. **App-side (magic-items pattern)**: add the missing option(s) to `TYPE_OPTIONS` in `src/components/2024/monsters/Monster2024FilterControls.jsx` (at minimum `Swarm`) + a data-derived regression test asserting every unique `type` value in `monsters.json` matches ≥1 dropdown option (explicit documented exclusion list for any intentionally-unfilterable value). If the owner keeps parenthetical qualifiers upstream, the alternative is loosening the predicate in `src/hooks/useMonsterFilter.js:97` to strip `(...)` qualifiers before comparison — a semantics change; make it a deliberate, test-locked decision.
4. Never hand-patch dnd-tools' `public/data/` — the fix flows only through the sync.

### Severity
Broken feature — the Type filter is a primary filtering axis and silently cannot express 4 of the dataset's 18 type values (19 monsters, 3.0%); users get "No monsters match" semantics with no recovery affordance beyond clearing the filter. Slightly smaller blast radius than the magic-items instance (no dead option; case-duplicates already absorbed), but the same class and the same fix pattern applies.

## Resolution

**FIXED — 2026-12-11, same session as filing, as the first instance of the new owner rule** (`.opencode/plans/README.md` decisions log: "Upstream data bugs — fix at source, never leave unresolved"; upstream fix → commit → `npm run sync-data` → commit here).

### What was done
1. **Upstream (dnd-campaign-suite, commit `bae97572c`)**: `public/data/monsters.json` normalized — 6× `"swarm of Tiny beasts"` → `"Swarm"` (joining the 11 existing; Swarm rows now 17), `"humanoid (any race)"` (`bard`) and `"humanoid (thri-kreen)"` (`thri-kreen`) → `"Humanoid"` (title-case count now 46). `sleepService.test.js` disk-canary updated to the new truth (`monsterRow('Bard').type` is now `'Humanoid'`; the test's intent — the type-gate fall-through for a non-excluded type — is preserved). `travelEventProse.js` already strips qualifiers defensively (`split(/[\s(]/)[0]`) — no code change; its synthetic fixture still exercises the parser's robustness. Campaign-suite FULL suite: 3904 files / 38707 tests pass.
2. **Sync**: `npm run sync-data` → `copied=1` (monsters.json); `sync-data:check` → drift=0.
3. **App-side (dnd-tools)**: `Swarm` option added to `TYPE_OPTIONS` in `src/components/2024/monsters/Monster2024FilterControls.jsx` (alphabetical position + data-provenance comment). New regression test `src/components/2024/monsters/Monster2024FilterControls.typeVocabulary.test.jsx` (magic-items drift-lock pattern): CASE-FOLDED two-way equality — dropdown option values === unique `monsters.json` type values in both directions (case-folding BEFORE dedupe is load-bearing: the data legitimately carries lowercase/title-case pairs the predicate absorbs) — plus normalization locks (Swarm option present; the three stale variants absent from data).
4. **Display consequence (accepted)**: Bard/Thri-Kreen stat-block headers now read "medium humanoid, any alignment" (live-verified) — the parenthetical qualifiers are gone from those two rows. Other parenthetical display text (e.g. Doppelgangers' " (any race)") comes from the separate `subtype` field — intentional content, untouched. Probe gotcha recorded in the playbook: React splits interpolated JSX into separate text nodes, so a `body.textContent.includes(...)` hit does not imply any single text node contains the string.

### Verification
- **Live** (`http://localhost:5173/dnd-tools/monsters/search`): Type dropdown = All + 15 options with Swarm between Plant and Undead; Type=Swarm → **17 cards**; Type=Humanoid → **81 cards** including Bard and Thri-Kreen; Bard card header "Medium humanoid, any alignment"; zero console errors; `monsterFilter` restored to the pre-probe snapshot.
- **Tests**: dnd-tools targeted set 70/70 (new vocabulary test + controls + crDecimals + useMonsterFilter ×3 + MonsterSearch), FULL suite 2512/2512, `npm run lint` clean; campaign-suite targeted 33/33 (sleepService, travelEventProse, both swarm half-HP modal tests) + full 38707/38707.

### Files changed
- dnd-campaign-suite `bae97572c`: `public/data/monsters.json` (8 type strings), `src/services/rules/features/sleepService.test.js` (canary + title wording).
- dnd-tools: `public/data/monsters.json` (synced), `src/components/2024/monsters/Monster2024FilterControls.jsx` (+Swarm), `src/components/2024/monsters/Monster2024FilterControls.typeVocabulary.test.jsx` (new).