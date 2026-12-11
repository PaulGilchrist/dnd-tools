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

## Resolution

**FIX: FIXED — suppression-by-ownership in the clause builder plus the badge in reactions.** The bug file's "Likely location" and "Suggested fix" were both accurate against the current snapshot; the suggested fix was implemented as written.

### What was actually wrong
- Live repro confirmed (2026-12-11, isolated-context tab): `?index=marilith` → Parry reaction rendered "Parry: …**Uses: 999**" with no usage text; "At Will" appeared nowhere on the card.
- Data re-verified against `public/data/monsters.json`: marilith's Parry is `{ usage: "At Will", uses: 999, maxUses: 999 }`; census over the file matches the bug file exactly (42 reactions carry `usage`, all 42 also carry `uses`, 33 of them `uses: 999`, exactly 1 uses-only — sphinx-of-wonder "Burst of Ingenuity"). No odd/empty `usage` values anywhere in the dataset.
- Blast-radius check before touching the clause builder: legendary actions carry ZERO `usage` (73 uses-only) so suppression cannot affect that section; lair-action items carry zero `usage`; actions carry 24 `usage` (15 with `uses` — the badge-duplication redundancy), traits 3, bonus_actions 16 (all with `uses`).
- Root cause as filed: `buildActionClauses` skipped `usage` ("UsageBadge in MonsterActions owns it") but kept `uses`/`maxUses` ("no badge, so they stay") — an assumption that did not hold for `MonsterReactions.jsx`, which never rendered a badge. Usage was skipped by the builder AND unrendered by the component while the 999 sentinel clause fired.

### Files changed
- `src/utils/monsterActionDetails.js` — `buildActionClauses` now wraps the `uses`/`maxUses` clauses in `if (!formatUsage(action.usage))`: when `usage` formats to a non-empty string the badge owns it and the machine count (with its 999 at-will sentinel) is suppressed. Gating on `formatUsage` rather than a bare truthiness check also covers a `usage: {}` object (formats to `''` → no badge → the `uses` clause still renders, so no information can be lost). Bare `{ uses }` / `{ maxUses }` inputs (no `usage`) are unchanged — the locked tests at the old lines 134–135 stay green.
- `src/components/common/MonsterActions.jsx` — `export { UsageBadge }` added alongside the default export (the established named-subcomponent pattern, cf. `MagicItemSpellcasting.jsx`'s `export { SpellCasting }`). No behavior change.
- `src/components/common/MonsterReactions.jsx` — imports `UsageBadge` and renders it inside the `<b>` after the name, mirroring MonsterActions' item structure (`name + badge + ":"`), guarded on non-string reactions.
- `src/utils/monsterActionDetails.test.js` — 2 regression tests: `uses`/`maxUses` suppressed when `usage` present (marilith Parry shape); `uses` still renders when `usage` formats to nothing (`''` and `{}`).
- `src/components/common/MonsterReactions.test.jsx` — 3 regression tests: string `usage: 'At Will'` renders "(At Will)" and "999" appears nowhere; object `usage: { type: 'per day', times: 1 }` renders "(1/Day)" with no "Uses: 1"; uses-only reaction (sphinx-of-wonder shape) still renders "Uses: 2".

### Side benefit (as predicted by the bug file)
The 31 badge-section items carrying BOTH `usage` and `uses` (15 actions + 16 bonus actions) no longer render the redundant "Uses: X" clause next to their badge — e.g. aboleth "Dominate Mind" now shows the "(2/Day)" badge without a trailing "Uses: 2". This closes the run-22 improvement-backlog redundancy item as a natural consequence; the separate name-embedded "(X) (X)" double-parenthetical class remains `bug-monster-usage-badge-duplication` (untouched, out of scope).

### Verification
- `npx vitest run src/utils/monsterActionDetails.test.js src/components/common/MonsterReactions.test.jsx` → 42 passed.
- `npx vitest run src/utils src/components/common` → 57 files, 965 passed. Full suite `npx vitest run` → 2537 passed.
- `npm run lint` → clean (0 errors, 0 warnings).
- Live re-verification (Playwright, fresh isolated context — no stale `monsterFilter`, persistent profile untouched, partition discarded on tab close):
  - `?index=marilith` → "Parry (At Will): The marilith adds 5 to its AC…" ✓ exact Expected; zero "999" anywhere on the card; trigger clause still renders.
  - `?index=arch-hag` → "Tongue Twister (At Will): …" ✓ (second 999-sentinel instance), no "999".
  - Adjacent sanity — `?index=aboleth`: Dominate Mind badge "(2/Day)" still renders ✓; its redundant "Uses: 2" clause gone (side benefit); uses-only legendary-pool item still renders "Uses: 3" ✓ (suppression correctly inert without `usage`).
  - `?index=sphinx-of-wonder` → "Burst of Ingenuity: … Uses: 2" ✓ unchanged (the one uses-only reaction).
- `git status --porcelain public/data/` → clean (no data changes; the fix is purely in the render pipeline).