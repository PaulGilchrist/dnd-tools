# bug-monster-reactions-usage-sentinel

### Summary
Monster reactions silently drop their human-readable `usage` field and instead render the machine-readable `uses` count — 33 of the 42 affected reactions display the internal sentinel "Uses: 999" where the stat block should say "At Will".

### Steps to reproduce
1. With the dev server running, open `http://localhost:5173/dnd-tools/monsters/search?index=marilith` (Marilith, CR 16 — within default XP range; if a stale `monsterFilter` hides the target, `localStorage.removeItem('monsterFilter')` + reload first).
2. In the expanded card, find the **Reactions** section → the "Parry" entry.
3. Observe the rendered line: `Parry: The marilith adds 5 to its AC against that attack, possibly causing it to miss.` + a trigger clause + **`Uses: 999`**.
4. Compare with any Actions-section entry that carries `usage` — e.g. `http://localhost:5173/dnd-tools/monsters/search?index=aboleth` → "Dominate Mind (2/Day)" renders a UsageBadge "(2/Day)" after the name. The same `usage` data renders in Actions but nowhere in Reactions.
5. Data ground truth (`public/data/monsters.json`): marilith's Parry reaction is `{ name: "Parry", trigger: ..., description: ..., usage: "At Will", uses: 999, maxUses: 999, automation: {...} }`.

### Expected behavior
The reaction's usage should be visible in human-readable form, consistent with the Actions/traits/bonus-action sections: "Parry … (At Will)" (or the printed-form equivalent), and the internal `uses` sentinel should never reach the page.

### Actual behavior
- No usage text renders for reactions. The `uses`/`maxUses` clause renders the raw value: **"Uses: 999"** on 33 reactions (all the "At Will" cases — arcanaloth.Counterspell, arch-hag.Tongue Twister, marilith.Parry, …).
- The other 9 reactions with `usage` render bare "Uses: N" ("1/Day" data → "Uses: 1") — degraded rather than wrong, but still not the printed form.
- Census over `monsters.json`: 42 reactions carry `usage`; all 42 also carry `uses` (33 of them `uses: 999`); exactly 1 reaction carries `uses` without `usage` (sphinx-of-wonder "Burst of Ingenuity", uses=2 — renders meaningfully, unaffected).
- The `automation` metadata present on all 42 usage-carrying reactions is correctly excluded from rendering (no leak).

### Likely location
Confident — a two-part ownership gap:
- `src/utils/monsterActionDetails.js` lines 171–177 (`buildActionClauses`): `usage`/`recharge` are "deliberately NOT clauses here — UsageBadge in MonsterActions owns them", while `uses`/`maxUses` "have no badge, so they stay" and push `Uses: ${action.uses}` raw.
- `src/components/common/MonsterReactions.jsx`: renders name + description + `MonsterActionDetails` only — it never renders `UsageBadge` (which lives in `MonsterActions.jsx`). The badge-owns-usage assumption therefore does NOT hold for the reactions section: usage is skipped by the clause builder AND unrendered by the component, while the sentinel `uses` clause fires.
- Unit tests at `src/utils/monsterActionDetails.test.js:134-135` lock `Uses: 2`/`Uses: 3` for bare `{ uses }`/`{ maxUses }` inputs (no `usage` present) — any fix must keep those green.

### Suggested fix
Make the two paths consistent, preferring suppression-by-ownership in the clause builder plus a badge in reactions:
1. In `buildActionClauses`: when `action.usage` is present (non-empty), skip the `uses`/`maxUses` clauses — the usage field is the authoritative human-readable form; `uses` is the machine-readable count (with 999 as its at-will sentinel).
2. In `MonsterReactions.jsx`: render the same `UsageBadge` MonsterActions uses (export it or extract it) so reaction usage shows "(At Will)" / "(1/Day)".
Side benefit: this also removes the "(X) … Uses: X" redundancy on the 31 badge-section items (actions/traits/bonus actions) that carry BOTH `usage` and `uses` — currently the badge and the Uses clause both render the same fact (tracked separately as an improvement-backlog item).
Alternative (if touching MonsterReactions is unwanted): map the sentinel at render time (`uses === 999` → "At Will") — but that hardcodes a data convention in the view layer and leaves usage/recharge object forms unhandled; not recommended.

### Severity
Minor UX issue — incorrect content visible to users ("Uses: 999" is not a game concept; 33 cards affected) plus missing usage text on 42 cards. No data-integrity risk: the defect is purely in the render pipeline; `public/data/` is self-consistent (usage holds the printed form, uses holds the machine count).