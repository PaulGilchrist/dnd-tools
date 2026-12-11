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