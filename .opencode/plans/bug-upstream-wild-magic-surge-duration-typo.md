# bug-upstream-wild-magic-surge-duration-typo

### Summary
The Wild Magic Surge table's row `77-80` carries `duration: "1 hours"` — ungrammatical (and inconsistent with every other row's duration vocabulary), while the same row's own effect text says "poisoned for **1d4** hours", strongly suggesting the duration value is a truncation of `"1d4 hours"`.

### Steps to reproduce
1. With the dev server running (`http://localhost:5173`), open `http://localhost:5173/dnd-tools/rules/wild-magic-surge` (either rule version — the lane renders the same 5e table under both).
2. In the Surge Table, find the row whose d100 range is `77-80`.
3. Read the Duration column for that row.

### Expected behavior
The Duration cell should read a grammatical, consistent value — most plausibly `"1d4 hours"`, matching the row's own effect text ("Random creature within 60 ft is poisoned for 1d4 hours.") and the table's existing duration vocabulary (`1 minute`, `1 hour`, `start of your next turn`, …).

### Actual behavior
The Duration cell renders **"1 hours"**. Live-verified (run 39, 2026-12-12): the DOM row reads `77-80 | 1 hours | Random creature within 60 ft is poisoned for 1d4 hours.` — the app renders the data faithfully; the defect is in the data itself. Also visible in the real-PDF print audit (`.playwright-mcp/wild-magic-surge-5e-cold.pdf`, row 77-80).

### Likely location
**UPSTREAM DATA — belongs in dnd-campaign-suite** (confident). The value lives at `public/data/wild-magic-surge.json` line 99: `"duration": "1 hours"` (row `77-80`). `public/data/` is synced one-way from dnd-campaign-suite via `npm run sync-data`, so patching here would be overwritten. The dnd-tools renderer (`WildMagicSurge.jsx` / TableInfo) is correct — it prints the field verbatim. Census note: this is the ONLY `"1 hours"` hit in the whole synced corpus (grep over `public/data/`); the 2024 sorcerer surge table nested in `2024/classes.json` is unaffected.

### Suggested fix
Per the standing owner rule (fix at source, never leave unresolved): edit `public/data/wild-magic-surge.json` in dnd-campaign-suite — change the `77-80` row's `duration` from `"1 hours"` to `"1d4 hours"` (cross-check against the authoritative table in dnd-campaign-suite's own rendering; the row's effect text is the internal evidence for `1d4`). Then commit upstream, run `npm run sync-data` + `sync-data:check` (drift=0) here, commit the synced result, and move this file to `resolved/` in the same run. No dnd-tools code change is needed.

### Severity
Minor UX issue — user-facing reference text on a rules lane is grammatically wrong and internally contradicts its own row; no feature or data pipeline is broken.