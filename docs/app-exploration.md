# dnd-tools — App Exploration Map

> **FOLD STAMP 2026-12-12** — the runs 21–51 generation (folded at completion of the `share-link-affordance-parity` improvement run, `1800af0`, immediately after the run-51 descent) moved to `docs/app-exploration-archive-2026-12-12.md`. **This stub is FRESHLY-FOLDED: per-section details must be RE-DERIVED LIVE, never trusted from the archive** — archive rows are stale working memory (descend before trusting, per the event-driven staleness rule). Run numbering: last explorer descent = run 51; the `1800af0` implementer/verification session is run 52; the next `e2e-explore` cycle continues from there. Mechanics (setup recipes, reliable selectors, data quirks, pitfalls) live in `docs/test-setup-playbook.md` — derive probe contracts from the playbook, not from archive rows.

## Priority Targets (deepen first)

Seeds for the next `e2e-explore` cycle:

1. **Sibling-lane share/URL-filter lane (NEW surface — `1800af0`, ZERO explorer coverage; top target).** The share-link-parity work extracted `FilterShareRow` (`.filter-share`, old `.spell-share*` classes are GONE) onto all four filter lanes and added mount-only URL-param filter loading to monsters/search, magic-items, and equipment via `createLaneFilterUrl` (`src/utils/laneFilterUrl.js`) + per-lane `*FilterUrl.js` configs + shared `*FilterOptions.js` vocabularies. Never-paired surface × probe-class tuples for this surface (harvested from the outgoing map's menu gaps):
   - **share URL × Back-button state** — OBSERVED DIVERGENCE, un-probed by any explorer: sibling-lane URL filters load MOUNT-ONLY (useState initializers) while `?index=` stays render-reactive — Back onto a filter-param URL does not re-apply (the class spells fixed with `useUrlFilterReapply`/`acc4acc`; NOT wired for the siblings — scope invention was rejected, so this is an open question, not a known defect). Derive the live contract; if it diverges, it is a candidate backlog bullet, not a re-fix.
   - **share URL × corrupt-localStorage cold load** — a corrupted lane filter key (`monsterFilter`/`magicItemsFilter`/`equipmentItemsFilter`, both shapes) co-present with URL params: which wins, what the sanitizeFilter warn signature is, whether the mount write converges (effect-persist vs write-through lanes behave differently — playbook recipe).
   - **version toggle × mid-URL-load sibling lane** — the siblings persist UNSUFFIXED shared keys (no `*Filter2024` may ever appear); toggle mid-load and mid-filter with URL params present; share-row capture after the toggle.
   - **share round-trip × bookmark persistence** — a `bookmarked=true` share URL opened in a partition with NO bookmark list (the predicate depends on a separate storage key) → empty-state/notice interaction.
   - **equipment conditional selects × URL params** — `?property=`/`?range=` params under Category=All (the persisted-inert-until-weapon semantics vs the URL boundary).
   - **monsters cleared-XP sentinel × share URL** — empty numeric params (`?xpMax=`) keep the `''` cleared-input sentinel through `paramsToFilter` (unit-locked; never explorer-probed).
2. **Shallow leftovers (CLOSED-by-verdict — do NOT descend absent a regression signal):** the outgoing map's two "shallow" Coverage rows (spells inverted-level-range hint region, equipment Potion-of-healing pair-swap region) were both judged complete at run 20 and closed by verdict in the run-51 header (hostile-probe floor menu EXHAUSTED against that generation). Their cores are deep rows in the archive.
3. **Carried Blocked/not-verified premises (descend ONLY if the premise changes):** clipboard-permission DENIAL path (structurally unverifiable in the headless profile); PlayerClassFeatures "Features" header scroll call-site (data-unreachable — all 5e classes carry `features: []`; re-probe only if upstream ships a non-empty array); diacritics/NFC palette classes (vacuous — all indexed names pure ASCII); fighting-styles era-mixed dataset (model knowledge, not fileable); magic-items "varies"/compound rarity + `jallarsis-storm-of-radiance` `classes: []` (upstream data questions).
4. **Event-driven archive depth:** runs 21–51 (`docs/app-exploration-archive-2026-12-12.md`) and the older archives (`-2026-12-11.md` runs 14–19, `-2026-12-10-2.md` runs 6–13, `-2026-12-10.md` runs 1–5) hold un-re-verified probe depth — descend a lane only on a regression signal or a `git log` hit against that lane's source paths.

- **Fold-gate note:** the floor menu was declared EXHAUSTED against the runs 21–51 map at run 51; the share/URL-filter lane above is the one genuinely NEW surface since — the next cycle opens on it, and the floor menu should be re-expanded with any probe classes the new surface invites.

## Depth Seeds (claims to beat) *(carried — unverified)*

- The **61px sub-pixel landing** tolerance (`rect.top` ≈ 61 ± <1 at settled scroll) WITH the post-`a7cd1ef` **visibility precondition**: the landing applies ONLY to targets whose header is NOT fully visible below the navbar line at the 300ms decision point — a fully-visible header skips the scroll (scrollY delta 0) on every entry path (deep link/palette/Reveal/click alike). A "didn't land at 61" read on a near-top target is the guard working. Isolated-context viewport caveat: resize to 1280×720 before landing probes; poll-to-stability is mandatory.
- The **four-lane filter-URL contract** (`1800af0`, shipped, zero explorer descent): share capture = every FILTER_PARAM_KEY with `All` enum values + `/dnd-tools/` base + no `?index=`; bogus enum params clamp to the lane default (UI/URL/storage three-way agreement); Reset/Reveal strip filter params preserving `?index=` with the typed-filter no-churn guard. Beat it with the hostile classes in Priority Target 1.
- **Theme lane resolution matrix + cross-tab sync** (post-`273830b`/`210e39d`): `?theme=` strict-`===` gate, param-beats-stored, redirect-boot-param paints target theme at first styled frame, guarded cross-tab adoption with no-re-persist — re-derive from the playbook recipe; re-probe only if `theme.js`/`ThemeContext.jsx`/`index.html` change.
- **Palette selection invariants + normalization** (post-`4a1c8d6`/`6f98bd8`): null activeIndex sentinel, Enter inert on empty/whitespace/zero-match, hyphen↔space equivalence, apostrophe gap — QUERY-FORMAT RULE: probe BOTH hyphenated and spaced query forms after any match-logic change.
- **Keyboard card-toggle contract on ALL card lanes** (post-`5cbca0b` `cardToggleProps`): Enter → `.active` + `aria-expanded` + `?index=` write; Space → collapse + URL clear + scrollY delta 0; nested isolation (lore subtype, 2024 majors); overlay dialog focus management (post-`7e871f0` `useOverlayDialog`).

## Coverage

_(Depth legend: **deep** = multiple probe classes exercised live this cycle; **shallow** = single pass; **not re-verified** = archive depth is stale working memory, descend before trusting. Verified column = date + run that proved the row live.)_

| Lane | Depth | Verified | Key source paths | Notes |
|---|---|---|---|---|
| _(fresh generation — no rows yet; every lane's depth lives in the archives, descend before trusting)_ | | | | |

## Blocked / not verified

- Clipboard-permission variance in non-secure contexts — structurally unverifiable in the headless profile; the COPY-LINK HAPPY PATH is verified live (runs 24/52); only the DENIAL→manual-fallback path remains unexercised.
- PlayerClassFeatures "Features" header scroll call-site — data-unreachable (all 12 5e classes carry `features: []` behind two guards; 2024 has no `features` field); locked only by `src/utils/scrollBehavior.test.js`. Re-probe only if upstream ships a non-empty `features` array.
- Diacritics/soft-hyphen/NFC palette classes — vacuous against current data (all palette-indexed names pure ASCII; only non-ASCII in prose is `×` U+00D7).
- Magic-items "varies"/compound rarity values (14 items) + `jallarsis-storm-of-radiance` `classes: []` — upstream data questions (dnd-campaign-suite).
- Fighting-styles era-mixed dataset — era attribution is model knowledge; data-vs-printed-book verification is structurally impossible; not fileable without upstream version fields.
- Data-vs-printed-book verification — structurally impossible (no source-book access); divergences are NOT fileable here.
- GM-facing-notes intent boundary (rays/lair/legendary prose) — upstream/product question; the GM-enforced/"advisory" register stays DEFERRED.
- Deployed GitHub Pages site — local is the reference; compare only on a production-only symptom.
- **Sibling-lane Back-button filter divergence (run-52 implementer observation, un-probed)** — monsters/magic-items/equipment URL filters are mount-only-loaded; Back onto a filter-param URL does not re-apply. Out of the parity scope by design; see Priority Target 1's first tuple.

## Improvement backlog

_(live open-items list; `e2e-implement-improvements` removes bullets once resolved. NOT bug files.)_

