# bug-upstream-monster-internal-metadata-leaks

**UPSTREAM DATA FIX — BELONGS IN DND-CAMPAIGN-SUITE.** Root cause is internal engine/QA metadata embedded in `public/data/monsters.json` prose and note fields that the app renders verbatim as card text. Per the owner rule (`.opencode/plans/README.md` decisions log): fix at source → commit upstream → `npm run sync-data` → commit here. Never hand-edit `public/data/`.

### Summary
Internal authoring metadata — truncated `te` (te_grants) effect-key tokens, internal QA ticket IDs (MA-0087/MA-0115/MA-0146), "(no X consumer)" app-implementation notes (27 instances, 12 distinct), and data-modeling notes ("square→radius picker approximation") — is embedded in ~71 string values across 11 rendered field classes on 30+ monsters, and renders as if it were game text on the expanded cards.

### Steps to reproduce
Live-confirmed instances (dev server, default filters):
1. `http://localhost:5173/dnd-tools/monsters/search?index=beholder` → Actions → Eye Rays → Slowing Ray renders "…(rounds:2 clock — MA-0087 slowed trio te)." and Enervation Ray "…(no_healing te, rounds:2 clock)." — an internal ticket ID and a truncated `te` token inside the ray's prose; Charm Ray's duration_note ends "…damage-wake is GM-enforced (no charmed-wake consumer)."
2. `http://localhost:5173/dnd-tools/monsters/search?index=adult-copper-dragon` → Lair Actions → the mud zone's advisory renders "Canonical shape is a 10-foot-square area — modeled as a 10-ft radius picker (square→radius approximation; GM positions the area)." and "…GM-enforced (no rescue-engine consumer)." — app-rendering-modeling language as card text.
3. `http://localhost:5173/dnd-tools/monsters/search?index=aboleth` → Legendary Actions → the pool pseudo-entry renders "Advisory: (advisory — no lair flag consumer; GM-enforced)." — the value even repeats the label's own word.

Census-only instances (same rendering paths as the confirmed ones — `duration_note` renders via MonsterRays' prose clause, `advisory`/`advisory_message` via MonsterGenericFields, `save_effect`/`description` via renderDescription/clauses):

| Field path (monsters.json) | Leaking values | Monsters | Pattern classes |
|---|---|---|---|
| actions[].rays[].duration_note | 23 | 6 (beholder, beholder-zombie, death-tyrant, gazer, spectator, elemental-cataclysm) | te, MA-id, consumer |
| legendary_actions[].description | 11 | 10 | te, MA-id, consumer |
| legendary_actions[].advisory_message | 8 | 6 | MA-id |
| legendary_actions[].save_effect | 6 | 6 | te, consumer, MA-id |
| lair_actions[].description | 6 | 3 | consumer, MA-id |
| lair_actions[].zone.advisory | 4 | 3 | consumer, te |
| actions[].zone.advisory | 4 | 4 | te, MA-id |
| lair_actions[].save_effect | 4 | 4 | consumer, te |
| lair_actions[].rescue_check.advisory | 2 | 2 | consumer |
| lair_actions[].advisory_message | 2 | 2 | MA-id, consumer |
| actions[].rays[].advisory | 1 | 1 | te |

Whole-file pattern counts: `(no X consumer)` ×27 (12 distinct values — "rescue-engine", "movement-cost", "zone", "re-save", "charmed-wake", "grid-move", "instakill", "tether", "random-choice", "selective-immunity", "buried-state", "lair-cadence"); standalone `te` tokens ×24 (the data also carries a `te_grants` field ×10 — the prose "te" is its abbreviation/truncation); MA-#### IDs ×4+.

NOT in scope (verified): `reactions[].automation.description` ×2 also contains internal jargon ("pending-Done window", "advisory legs (gridless)") — but `automation` is excluded from rendering (unknownActionFields whitelist), so nothing user-visible ships. The labeled engine-key rendering ("Ladder: paralyzed", "Clock rounds: 600") is the documented Q2 design decision (MonsterRays.jsx comment) — a completeness feature, not a defect; this file is about internal references INSIDE prose sentences meant to read as game text.

### Expected behavior
Player-facing prose (descriptions, save effects, duration notes, advisories) contains game content only. GM-adjudication guidance that is genuine game guidance ("…is GM-enforced.", "RAW carries no half-on-success clause") may stay — it is readable and useful. Internal references (effect-key tokens, ticket IDs, consumer-architecture notes, modeling approximations) do not belong in rendered text.

### Actual behavior
The strings above render verbatim into expanded monster cards (two instances live-confirmed pixel-for-pixel, the rest share the same rendering paths). A player reading the Beholder's Eye Rays sees "MA-0087 slowed trio te" and "(no charmed-wake consumer)"; the Adult Copper Dragon's lair section explains its own picker implementation.

### Likely location
Confident: `public/data/monsters.json` (data defect — the app renders what the data says; its renderers behave as designed). **Upstream data fix — belongs in dnd-campaign-suite.**

### Suggested fix
Upstream, two viable directions (owner's call):
1. **Strip/move**: remove the internal-reference fragments (parenthetical "(no X consumer)" notes, "te"/"MA-####" tokens, modeling notes) from the player-facing prose fields, keeping genuine GM-adjudication sentences; or move them to a dedicated GM-facing field the app can choose not to render.
2. **Filter at sync**: if campaign-suite intends these notes to stay in its source, the dnd-tools sync manifest/transform could strip them on copy — but that hides the problem for every consumer, so direction 1 is cleaner.
A cheap upstream lock: regex-scan synced prose fields for `\bte\b`, `MA-\d{4}`, `\(no [a-z -]+ consumer\)`, `picker`, `consumer` before commit. Here: after the upstream fix, `npm run sync-data` + `sync-data:check` (drift=0) + commit; re-verify beholder/adult-copper-dragon/aboleth cards.

### Severity
Minor UX issue — cosmetic/content-quality defect on 30+ cards (beholder-class iconic monsters included); no functional, filtering, or data-integrity impact (the structured engine fields themselves are fine; only prose strings carry the leaks). Consolidated into one file so the upstream fix ships in a single sync loop, companion to `bug-upstream-monster-data-typos.md`.