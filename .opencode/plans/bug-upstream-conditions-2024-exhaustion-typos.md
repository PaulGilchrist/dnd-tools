# bug [UPSTREAM DATA — belongs in dnd-campaign-suite]: typos in the 2024 Exhaustion condition text

**Filed:** 2026-12-10 (QA run 5) — confirmed against `public/data/conditions.json` and rendered live on `/dnd-tools/rules/conditions` under 2024.

## Summary

The 2024-tagged Exhaustion entry in `conditions.json` contains two user-visible typos in its description: "While you have the Exhaustion condition **vou** experience the following effects." and "<b>**Exhaistion** Levels:</b> This condition is cumulative." The app renders the source text faithfully — the defect is in the synced data, not the app.

## Steps to reproduce

1. With rule version 2024, open `http://localhost:5173/dnd-tools/rules/conditions?index=exhaustion`.
2. Read the expanded Exhaustion card body (or inspect `public/data/conditions.json`, the entry with `"rules": "2024"` and `"name": "Exhaustion"`).

## Expected behavior

Clean SRD-style text: "you experience" / "Exhaustion Levels:".

## Actual behavior

Rendered card shows "vou experience" and "Exhaistion Levels:". Verified verbatim in the source JSON:

```
'While you have the Exhaustion condition vou experience the following effects.<br/><br/><ul><li><b>Exhaistion Levels:</b> This condition is cumulative.  Each time you receive it, ...'
```

## Likely location

**Upstream data fix — belongs in dnd-campaign-suite.** `public/data/conditions.json` (2024 Exhaustion entry, `description` field) is synced one-way via `npm run sync-data`; patching it here would be overwritten by the next sync. The app-side rendering (`src/components/rules/Conditions.jsx`) is correct.

## Suggested fix

Correct the two typos in dnd-campaign-suite's source data, re-run the sync (`npm run sync-data`), and verify on `/dnd-tools/rules/conditions` under 2024. No code change in dnd-tools.

## Severity

Minor UX issue (text quality) — user-visible misspellings in official reference content on a 2024-only rules page; no functional impact.