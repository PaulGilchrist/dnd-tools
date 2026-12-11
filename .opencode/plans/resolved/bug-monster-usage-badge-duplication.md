# bug-monster-usage-badge-duplication

### Summary
`UsageBadge` appends "(Recharge 5-6)" / "(2/Day)" after action names that already embed the same usage in the printed-stat-block convention — 55 items render a doubled parenthetical, e.g. "Acid Breath (Recharge 5-6) (Recharge 5-6):".

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/monsters/search?index=adult-black-dragon` (reset any stale `monsterFilter` first if the target is hidden).
2. In the expanded card's **Actions** section, read the "Acid Breath" entry line.
3. CONTROL (no duplication): open `http://localhost:5173/dnd-tools/monsters/search?index=adult-blue-dracolich` → "Lightning Breath" carries the same `usage: {type: "recharge on roll", min_value: 5}` data but its NAME has no embedded parenthetical — it renders once: "Lightning Breath (Recharge 5-6): …".
4. Second duplicated instance: `http://localhost:5173/dnd-tools/monsters/search?index=aboleth` → "Dominate Mind (2/Day) (2/Day): …".

### Expected behavior
One usage parenthetical per entry. When the action name already states the usage (the data follows the printed convention of embedding it in the name — "Acid Breath (Recharge 5-6)"), the badge should suppress the already-stated part. The codebase has direct precedent for this discipline: `buildActionClauses`' `describedIn`/`skipDescribed` helpers suppress clauses the description already states.

### Actual behavior
- `UsageBadge` (MonsterActions.jsx) unconditionally renders `&nbsp;({parts.join(', ')})` after the name — no check against the name text.
- Duplicated census over `public/data/monsters.json` (badge scope = actions/traits/bonus_actions, the lists MonsterActions renders):
  - 51 items carry a `recharge` field whose formatted text ("Recharge X") is already contained in the name — 49 actions + 2 bonus actions. Nearly all are dragon breath weapons (adult-black-dragon Acid Breath, adult-blue/brass/bronze/copper/gold/green … Lightning/Fire/Acid/Poison Breath (Recharge 5-6), abominable-yeti Cold Breath (Recharge 6), …).
  - 4 items carry a string `usage` already contained in the name — aboleth "Dominate Mind (2/Day)", banshee "Deathly Wail (1/Day)", orcus "Conjure Undead (1/Day)", sun-wukong "Pluck a Hair (1/Day)".
- Live-verified instances: adult-black-dragon "Acid Breath (Recharge 5-6) (Recharge 5-6):" and aboleth "Dominate Mind (2/Day) (2/Day):"; control adult-blue-dracolich "Lightning Breath (Recharge 5-6):" (single).

### Likely location
Confident: `src/components/common/MonsterActions.jsx` — the `UsageBadge` component builds `parts` from `formatUsage(item.usage)` and `item.recharge` (via `src/utils/monsterActionFormat.js`) without comparing against `item.name`. The data is NOT defective: name-embedded usage is the printed stat-block convention (and the names are used for card titles / palette entries), so the fix belongs view-side.

### Suggested fix
In `UsageBadge`, filter out parts whose formatted text is already contained in `item.name` (per-part, so a hypothetical usage+recharge combination suppresses only the stated part):
```jsx
const parts = [];
const usageText = formatUsage(item.usage);
if (usageText && !item.name?.includes(usageText)) parts.push(usageText);
if (item.recharge) {
    const rc = `Recharge ${String(item.recharge).replace(/^Recharge\s*/i, '')}`;
    if (!item.name?.includes(rc)) parts.push(rc);
}
```
(If `parts` ends up empty the badge already returns null.) Add a colocated test with both a name-embedded fixture ("Acid Breath (Recharge 5-6)" + recharge "5-6" → no badge) and a bare-name fixture ("Lightning Breath" + recharge "5-6" → "(Recharge 5-6)"). Note: a related redundancy — 31 badge-section items carrying BOTH `usage` and `uses` render "(X) … Uses: X" — is tracked as an improvement-backlog item; the clause-builder suppression proposed in `bug-monster-reactions-usage-sentinel.md` would close it too.

### Severity
Minor UX issue — visibly wrong content on 55 cards, heavily concentrated in iconic monsters (dragon breath weapons are among the most-browsed entries), but the information is redundant rather than false, and no data or state is affected.

## Resolution

**FIXED — view-side, as diagnosed.** Root cause confirmed exactly as the bug file stated: `UsageBadge` in `src/components/common/MonsterActions.jsx` pushed `formatUsage(item.usage)` and the `Recharge …` part unconditionally, with no containment check against `item.name`.

### What was verified before fixing
- **Data assertion holds (NOT upstream)**: offline census over `public/data/monsters.json` (script-derived, badge sections = actions/traits/bonus_actions) reproduced the file's counts exactly — 51 items whose `recharge` field formats to text already contained in the name, plus 4 string-`usage` items (aboleth, banshee, orcus, sun-wukong) = 55. Name-embedded usage is the printed convention; names are used for card titles/palette, so the fix belongs view-side. `recharge` is always a string (117 items); `usage` shapes: string ×64, `{type:'recharge on roll', min_value}` ×7, `{type:'per day', times}` ×11, `{type:'recharge after rest', rest_types}` ×3 — no item carries both an object recharge-form usage AND a `recharge` field (0), so no intra-badge duplication class exists.
- **Live repro (isolated `qa-badge-dup` context, closed = exact cleanup)**: adult-black-dragon rendered `Acid Breath (Recharge 5-6) (Recharge 5-6):`, aboleth `Dominate Mind (2/Day) (2/Day):`, control adult-blue-dracolich `Lightning Breath (Recharge 5-6):` (single) — all three matched the bug file.

### Fix
- `src/components/common/MonsterActions.jsx` — `UsageBadge` now suppresses any part already stated in `item.name`, per-part (so a hypothetical usage+recharge combination drops only the stated part), reusing the established `isAlreadyDescribed` plain-substring helper from `src/utils/monsterActionFormat.js` — the same guard discipline as `buildActionClauses`' `skipDescribed`. No new helpers or architectures; the existing `parts.length === 0 → null` guard already handles full suppression. `MonsterReactions.jsx` imports the same `UsageBadge`, so reactions were covered by the one edit. No 2024 sibling consumer exists (`src/components/2024/monsters/` is filter/search only; stat-block rendering is shared through `src/components/common/`).
- `src/components/common/MonsterActions.usageBadge.test.jsx` (new, topic-suffixed per the `Monster2024FilterControls.*.test.jsx` convention) — 6 tests locking both directions: name-embedded fixture suppresses ("Acid Breath (Recharge 5-6)" + recharge `5-6` → exactly one "Recharge 5-6"; "Dominate Mind (2/Day)" + usage `2/Day` → one), bare-name control still renders ("Lightning Breath" + `5-6` → "(Recharge 5-6)"; "Deathly Wail" + `1/Day`), per-part combination ("Tail Sweep (3/Day)" + usage + recharge keeps the recharge), and object recharge-on-roll usage on a bare name. Note: the badge renders `<span>&nbsp;(…)</span>` — the test helper normalizes U+00A0 to spaces for readable assertions.

### Verification
- `npx vitest run src/components/common/MonsterActions.usageBadge.test.jsx` → 6/6 pass.
- `npx vitest run src/components/common/` → 594/594 pass (no unrelated failures).
- `npm run lint` → zero errors, zero warnings.
- Live re-run of the original repro (fresh loads, isolated context): adult-black-dragon → **"Acid Breath (Recharge 5-6):" SINGLE**; aboleth → **"Dominate Mind (2/Day):" SINGLE**; control adult-blue-dracolich → "Lightning Breath (Recharge 5-6):" unchanged single.
- Adjacent behavior sanity: abominable-yeti "Cold Breath (Recharge 6):" single (the `Recharge 6` variant suppresses too); duergar "Enlarge (Recharge after rest):" / "Invisibility (Recharge after rest):" badges RETAINED (names don't embed them); marilith "Parry (At Will):" reaction badge unaffected.

### Summary
`UsageBadge` (MonsterActions.jsx) now suppresses a usage/recharge part already embedded in the action name (printed convention, e.g. "Acid Breath (Recharge 5-6)"), using the `isAlreadyDescribed` substring discipline from the clause builder — 55 doubled-parenthetical items render one parenthetical; bare-name controls (e.g. "Lightning Breath (Recharge 5-6)") unchanged.