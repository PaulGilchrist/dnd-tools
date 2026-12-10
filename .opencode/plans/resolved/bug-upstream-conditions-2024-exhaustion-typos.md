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

## Resolution

**FIX: UPSTREAM — verified 2026-12-10 (QA run 5 follow-up). Diagnosis holds; no source change made in dnd-tools.**

### Verified defect (exact location)

`public/data/conditions.json` — the entry at lines 23–28: `"index": "exhaustion"`, `"name": "Exhaustion"`, `"rules": "2024"`. Its `description` field contains (verbatim substrings):

1. `"While you have the Exhaustion condition vou experience the following effects."` — **"vou"** should be **"you"**.
2. `"<b>Exhaistion Levels:</b> This condition is cumulative."` — **"Exhaistion"** should be **"Exhaustion"**.

Additional anomaly observed in the SAME description during verification (not named in the original bug, flagged for upstream while fixing):

3. `"Your Speed is reduced by a number of feet equal to 5 times your· Exhaustion level."` — a stray middle dot **U+00B7 (·)** directly after "your" (codepoint-verified); should presumably read "your Exhaustion level".

### Live render evidence

With `ruleVersion = '2024'` (nav "2024" button active, `aria-pressed="true"`), `http://localhost:5173/dnd-tools/rules/conditions?index=exhaustion` expands card `#exhaustion` (15 cards total = 14 untagged + the 2024 Exhaustion; the 5e variant correctly filtered out). Rendered `.card-body` text (DOMPurify output, text verbatim from source):

```
While you have the Exhaustion condition vou experience the following effects.
…
Exhaistion Levels: This condition is cumulative.  Each time you receive it, you gain 1 Exhaustion level. You die if your Exhaustion level is 6.
…
Speed Reduced: Your Speed is reduced by a number of feet equal to 5 times your· Exhaustion level.
…
```

### App-side rendering confirmed faithful (no app defect)

- `src/components/rules/Conditions.jsx` filters entries by the `rules` field (line 47: `condition.rules && condition.rules !== ruleVersion` → hidden) and passes the entry through untouched.
- `src/data/dataServiceHooks.js` (`useConditions`) fetches `data/conditions.json` directly via `useDataCache` — no description transformation anywhere.
- `src/components/rules/ConditionItem.jsx` renders `condition.description` through `renderHtmlContent` (`src/utils/htmlUtils.js`); DOMPurify's allowlist (`b`, `ul`, `li`, `br`, …) covers every tag in the string and sanitization does not alter text content — the typos are source text, not sanitization artifacts.
- The **5e** Exhaustion entry (lines 17–22, `"rules": "5e"`) is clean — no "vou"/"Exhaistion" (programmatically verified). File totals: 16 entries = 14 untagged + 1 × 5e + 1 × 2024, matching the playbook's data-quirks note.

### One-way sync confirmed

`scripts/sync-data.mjs`: "dnd-campaign-suite/public/data is the SOURCE OF TRUTH" — it copies the shared MANIFEST (which includes `conditions.json`) from `../dnd-campaign-suite/public/data` into `public/data/`. A local patch here would be overwritten by the next `npm run sync-data`. `git status --porcelain public/data/` verified clean after this verification.

### Action for dnd-campaign-suite

In dnd-campaign-suite's `public/data/conditions.json`, 2024-tagged Exhaustion entry: fix "vou experience" → "you experience", "Exhaistion Levels:" → "Exhaustion Levels:", and review the stray "your·" middle dot. Re-run the sync (`npm run sync-data` in dnd-tools), then verify on `/dnd-tools/rules/conditions?index=exhaustion` under 2024. No code change in dnd-tools.

### Out-of-scope observation (for upstream's awareness, NOT part of this bug)

The untagged **Deafened** entry (lines 13–16) reads "While you have the Deafened condition, **your** experience the following effect." — likely the same class of typo ("you experience"). Not verified against canonical SRD wording; flag to upstream as a candidate, do not re-file here.

## Upstream fix landed (2026-12-10 — follow-up to FIX: UPSTREAM above)

Paul approved fixing upstream in-session. In dnd-campaign-suite's `public/data/conditions.json` (committed there as `fix(conditions-2024-exhaustion-typos)`):

1. 2024 Exhaustion entry: "vou experience" → "you experience"; "Exhaistion Levels:" → "Exhaustion Levels:"; removed the stray U+00B7 middle dot ("your· Exhaustion level" → "your Exhaustion level").
2. Untagged Deafened entry (the out-of-scope candidate above, same typo class): "your experience" → "you experience".

`npm run sync-data` in dnd-tools copied only `conditions.json` (unchanged=17, drift=0 — no other data touched). Verification: repo-wide grep for all four defect strings returns zero matches; the synced dnd-tools copy is JSON-valid (16 entries) with zero defect strings; live render under rule version 2024 — `?index=exhaustion` expands (15 cards) with clean text ("you experience", "Exhaustion Levels:", no middle dot), and Deafened expands with "you experience the following effect". Bug moves to `resolved/` with the synced data committed in dnd-tools.