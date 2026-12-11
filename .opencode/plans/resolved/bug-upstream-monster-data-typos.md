# bug-upstream-monster-data-typos

**UPSTREAM DATA FIX — BELONGS IN DND-CAMPAIGN-SUITE.** Root cause is bad text in `public/data/monsters.json` (synced one-way from dnd-campaign-suite). Per the owner rule (`.opencode/plans/README.md` decisions log, precedent `d7d41919e`): fix at source → commit upstream → `npm run sync-data` → commit the synced result here. Never hand-edit `public/data/`.

### Summary
Six confirmed text typos across four monster records, all user-visible in rendered card prose: three dice-notation typos using letter `l`/`I`/`O` instead of digits (`12dl0`, `1dlO`, `1dl2`), two glued-word typos in prose ("halfas", "ofhours"), and one trait-name misspelling ("Eldrich Restoration") that contradicts the correct spelling in the SAME record's combat-strategy text.

### Steps to reproduce
Each string renders verbatim on the monster's expanded card (descriptions/traits/lair actions pass through `renderHtmlContent` unchanged). Verify live (dev server, default filters — all three records are within the default XP cap):
1. `http://localhost:5173/dnd-tools/monsters/search?index=adult-blue-dracolich` → Actions → "Lightning Breath" description reads "…taking 66 (12**dl0**) lightning damage on a failed save, or **halfas** much damage on a successful one."
2. `http://localhost:5173/dnd-tools/monsters/search?index=gas-spore` → Traits → the spore trait reads "…in a number **ofhours** equal to **1dl2** + the creature's Constitution…"
3. `http://localhost:5173/dnd-tools/monsters/search?index=ancient-silver-dragon` → Lair Actions → "…take 5 (**1dlO**) cold damage…"
4. `http://localhost:5173/dnd-tools/monsters/search?index=aboleth` → Traits → "**Eldrich Restoration**: If destroyed, the aboleth gains a new body in 5d10 days…" — while the SAME card's Combat Strategy section reads "**Eldritch Restoration** means dying in a poor spot still serves its plans…".

All four were live-confirmed in this session (rendered textContent captured).

### Expected behavior
Correct printed forms: `12d10`, `1d10`, `1d12`, "half as", "of hours", "Eldritch Restoration".

### Actual behavior (exact field locations in `public/data/monsters.json`)
| Record | Field | Actual | Expected |
|---|---|---|---|
| adult-blue-dracolich | `actions[]` "Lightning Breath" `.description` | `12dl0` (and `halfas`) | `12d10` (and `half as`) |
| gas-spore | `traits[]` `.description` | `1dl2` (and `ofhours`) | `1d12` (and `of hours`) |
| ancient-silver-dragon | `lair_actions[]` `.description` | `1dlO` (lowercase L + capital O) | `1d10` |
| aboleth | `traits[]` "Eldrich Restoration" `.name` | `Eldrich` | `Eldritch` |

Supporting evidence:
- The structured fields of the SAME dracolich action are spelled correctly (`damage_dice_primary: "12d10"`, `save_effect: "…66 (12d10) Lightning damage…"`) — only the prose `description` string carries the typo, so clause rendering is unaffected and the defect is prose-only.
- The aboleth record is internally inconsistent: the trait name says "Eldrich" while its own `combat-strategy` says "Eldritch Restoration" — decisive evidence of the intended spelling (a census finds "Eldrich" in exactly 1 of 636 monsters; 5 monsters carry the correct "Eldritch").
- Dice-notation census: the regex `\d+d[lIO]` over the full JSON finds exactly these 3 hits (no others).

### Likely location
Confident: `public/data/monsters.json` (data defect — NOT an app rendering bug; the app renders what the data says). **Upstream data fix — belongs in dnd-campaign-suite.**

### Suggested fix
In dnd-campaign-suite, fix the six strings in the monsters source, commit, then here: `npm run sync-data` (+ `sync-data:check` drift=0) and commit the synced result. A quick upstream sweep is worth running while in there: the `\d+d[lIO]` regex (3 hits today) and a glued-word scan of description prose ("halfas"/"ofhours" were found incidentally — a dictionary-based sweep may find more; the two confirmed instances both sat in records that ALSO had a dice typo, suggesting a shared authoring pass). Add a data-quality lock here if cheap (e.g. a `check-data-quality` rule flagging `\d+d[lIO]` dice tokens), mirroring the conditions-2024-exhaustion-typos precedent (`d7d41919e`).

### Severity
Minor UX issue — cosmetic/prose defects on 4 cards; no functional or mechanical impact (the machine-readable fields that drive filtering and clause rendering are correct). Filed as one consolidated file so the upstream fix ships in a single sync loop.

## Resolution

**CONFIRMED UPSTREAM — 2026-12-11 (fresh verification run).** Every claim in this file re-verified against current `public/data/monsters.json` and the live app; NOTHING drifted since the bug was filed. **No dnd-tools source or data change is warranted — the app renders what the data says.** The fix belongs upstream, in dnd-campaign-suite.

### Data-side re-census (2026-12-11, script-derived over `public/data/monsters.json`, 636 monsters)

All four records' typo'd strings still present at the exact field locations above:

| Record | Field path | Actual (still) | Expected |
|---|---|---|---|
| adult-blue-dracolich | `actions[]` "Lightning Breath" `.description` | contains `12dl0` AND `halfas` ("…taking 66 (12dl0) lightning damage on a failed save, or halfas much damage…") | `12d10` / `half as` |
| gas-spore | `traits[]` "Death Burst" `.description` | contains `1dl2` AND `ofhours` ("…killing the creature in a number ofhours equal to 1dl2 + the creature's Constitution score…") | `1d12` / `of hours` |
| ancient-silver-dragon | `lair_actions[]` `.description` | contains `1dlO` ("…or take 5 (1dlO) cold damage…") | `1d10` |
| aboleth | `traits[]` "Eldrich Restoration" `.name` | `Eldrich` — while the SAME record's field `combat-strategy` (note: hyphenated key) says "Eldritch Restoration means dying in a poor spot still serves its plans…" | `Eldritch` |

Supporting-evidence claims re-confirmed:
- The SAME dracolich action's structured fields remain correct: `damage_dice_primary: "12d10"`, `save_effect: "Failure: 66 (12d10) Lightning damage. Success: Half damage"` (zero `12dl0` hits in save_effect) — prose-only defect, as filed.
- Dice-notation census: regex `\d+d[lIO]` over the full file still finds **exactly 3 hits** (`12dl`, `1dl`, `1dl`) — no new drift.
- Spelling census: `Eldrich` appears in exactly **1** of 636 monsters (aboleth); `Eldritch` in **5** (aboleth, death-knight, flameskull, kenku, lich) — matching the file's internal-inconsistency argument.

### Live-side re-verification (2026-12-11, dev server, fresh isolatedContext tab `qa-upstream-typo-confirm`, closed after probing — persistent profile untouched)

Two of the four bug-file URLs probed; expanded-card `textContent` captured verbatim:
1. `http://localhost:5173/dnd-tools/monsters/search?index=adult-blue-dracolich` → Actions → "Lightning Breath (Recharge 5-6): … taking 66 **(12dl0)** lightning damage on a failed save, or **halfas** much damage on a success…" — BOTH typos rendered.
2. `http://localhost:5173/dnd-tools/monsters/search?index=gas-spore` → Traits → "…killing the creature in a number **ofhours** equal to **1dl2** + the creature's Constitution score…" — BOTH typos rendered.

(The ancient-silver-dragon and aboleth strings were re-confirmed at the data level this run; their live rendering was already captured at filing time via the same pass-through `renderHtmlContent` path.)

### Upstream fix route (per the owner rule, `.opencode/plans/README.md` decisions log; precedent `d7d41919e`)

1. Fix the six strings at the monsters source in **dnd-campaign-suite** (present locally at `../dnd-campaign-suite` — confirmed as the sync source), commit there.
2. Here: `npm run sync-data` (+ `sync-data:check` drift=0), then commit the synced `public/data/monsters.json` result. Never hand-edit `public/data/`.
3. Follow-up context (NOT implemented by this run): the suggested data-quality lock's host script **already exists** — `scripts/check-data-quality.mjs` (writes `docs/data-quality-report.md`, "flag, don't paper over" policy) — but has no `\d+d[lIO]` dice-notation rule yet; adding one there mirrors the filing suggestion. The bug-file-observed clustering (both glued-word typos sat in records that also had a dice typo) supports the suggested broader authoring sweep upstream.

### Closeout evidence

- `git status --porcelain public/data/` — clean before and after this run; NO data or source/test changes made.
- Only file modified in this run: this bug file (Resolution appended). Bug file stays in `.opencode/plans/` (upstream fix, not locally resolvable).

### UPSTREAM FIX LOOP COMPLETED — 2026-12-11

All six typos fixed at source, committed upstream, synced here, and re-verified live. Bug resolved.

**Upstream commit:** `b6fbb95eb` (dnd-campaign-suite) — six string fixes across 4 lines of `public/data/monsters.json`; re-serialization verified byte-identical to the original formatting (2-space indent), `git diff` showed ONLY the six intended strings. Post-fix data verification: all corrected values present, all old values absent, JSON parses, dice regex `\d+d[lIO]` now **0 hits** file-wide.

**Synced commit (this repo):** `3bdb136` — `npm run sync-data` copied `monsters.json` only (copied=1 unchanged=17); `npm run sync-data:check` afterwards: **drift=0** (copied=0 unchanged=18 missing=0). `public/data/` was never hand-edited here.

**Live re-verification** (dev server, fresh isolatedContext tab `qa-upstream-typo-fix`, closed after probing — persistent profile untouched; all three probed URLs):
1. `?index=adult-blue-dracolich` → rendered card reads "taking 66 **(12d10)** lightning damage on a failed save, or **half as** much damage on a successful one" — `12dl0`/`halfas` absent from rendered text.
2. `?index=gas-spore` → "killing the creature in a number **of hours** equal to **1d12** + the creature's Constitution score" — `ofhours`/`1dl2` absent.
3. `?index=aboleth` → trait name renders "**Eldritch Restoration**" — `Eldrich` absent file-wide.
(ancient-silver-dragon's `1dlO`→`1d10` verified at the data level; same pass-through render path as the other three.)

**Data-quality lock: ADDED.** `scripts/check-data-quality.mjs` gains a `dice-notation-typo` rule (`\d+d[lIO]\d*`, whole-string scan mirroring `ocr-suspect`, no length guard since the corrupted tokens are short). Result on the synced data: **0 findings** for the rule (104 total findings unchanged — the rule adds none); synthetic bad-token test passed (`12dl0`, `1dlO`, `1dl2`, `3dI6` all flagged; `12d10`, `1d10`, `1d12`, `2d6`, `1d4 + 1` all clean); eslint clean. Note: running the script in write mode also exposed a **pre-existing** staleness in the committed `docs/data-quality-report.md` (says "Files checked: 25" while the registry now has 23 — introduced by `0ca3cb0`, which shrank the registry without regenerating the report); the report was restored to its committed state and the staleness is left for separate housekeeping, as it is unrelated to this fix.

**Out-of-scope observation (NOT fixed, reported per instructions):** the gas-spore "Death Burst" description also contains the glued word `ofthe` ("poisoned for the rest ofthe duration") — same defect class as the two fixed glued words, but not one of the six confirmed typos, so it was left untouched. The upstream dice-regex sweep found exactly the 3 known hits and no new ones.
