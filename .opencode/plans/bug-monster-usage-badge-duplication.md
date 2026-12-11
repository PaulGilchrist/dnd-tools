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