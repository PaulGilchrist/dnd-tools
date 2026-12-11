# bug-upstream-monster-residual-engine-vocab-leaks

**UPSTREAM DATA FIX — BELONGS IN DND-CAMPAIGN-SUITE.** Root cause is residual internal engine/QA vocabulary left in `public/data/monsters.json` rendered prose fields after the 2026-12-11 metadata-strip loop (`904314a` upstream / `a6d66e6` here). Per the owner rule (`.opencode/plans/README.md` decisions log): fix at source → commit upstream → `npm run sync-data` → commit here. Never hand-edit `public/data/`.

### Summary
The upstream strip that closed `bug-upstream-monster-internal-metadata-leaks` missed a cluster of engine-implementation fragments that still render verbatim as game text on six monster cards: four "〈condition〉 is the mechanical marker" notes (one also carrying "no automatic-control subsystem"), one "no movement-distance producer", and two "〈N-ft〉 selection advisory — single armed target resolves" notes. All three fragment classes are vocabulary the strip's OWN catalog classified as internal/STRIPPED, so their survival is an incomplete-strip residual — not a deliberate keep.

### Scope boundary (read first — do NOT over-reach)
This file is deliberately NARROW. It covers only objectively-internal engine vocabulary that is **not GM-facing guidance**. The GM-enforced / "advisory" register (`"…is GM-enforced."`, `"GM picks targets"`, `"GM clears the charmed marker"`, `"(advisory — GM-enforced for monsters)"`, `"Command 1-round duration is advisory"`, `"attacker-origin range gate not enforced — advisory"`, the nightmare/orc-war-chief `advisory_message` sentences) is **explicitly OUT of scope** — that intent boundary was deferred to an upstream/product question in `docs/app-exploration.md` → `## Blocked / not verified` and in the original `bug-upstream-monster-internal-metadata-leaks` Resolution ("KEPT (boundary judgment — grammatical, GM-facing advisory register)"). Do not strip those here. The fix is surgical: remove ONLY the engine fragments listed below, keeping the surrounding "GM-enforced" sentences intact.

### Steps to reproduce
Dev server, default filters (all six records are within the default XP cap). Each fragment renders verbatim in the cited section:

1. `http://localhost:5173/dnd-tools/monsters/search?index=succubus` → Actions → **Charm** save_effect renders: *"…domination and command-control are GM-enforced (charmed is the mechanical marker; **no automatic-control subsystem**)."*
2. `http://localhost:5173/dnd-tools/monsters/search?index=adult-silver-dragon` → Legendary Actions → **Chill** save_effect renders: *"The target is paralyzed while the effect lasts — concentration and duration are GM-enforced for monsters (**paralyzed is the mechanical marker**)."*
3. `http://localhost:5173/dnd-tools/monsters/search?index=adult-red-dragon` → Legendary Actions → **Commanding Presence** save_effect renders: *"…compliance are GM-enforced (**charmed is the mechanical marker**). Command 1-round duration is advisory…"* (only the parenthetical is the leak; the rest is kept GM guidance).
4. `http://localhost:5173/dnd-tools/monsters/search?index=ancient-red-dragon` → Legendary Actions → same **Commanding Presence** save_effect, same "(charmed is the mechanical marker)" parenthetical. (Data-confirmed; identical render path to #3.)
5. `http://localhost:5173/dnd-tools/monsters/search?index=adult-black-dragon` → Legendary Actions → **Pounce** description renders: *"The dragon moves up to half its Speed (movement advisory — GM moves the token; **no movement-distance producer**), and it makes one Rend attack."*
6. `http://localhost:5173/dnd-tools/monsters/search?index=adult-black-dragon` → Legendary Actions → **Frightful Presence** description renders: *"…**60-ft selection advisory — single armed target resolves**; GM picks targets…"* — and `?index=adult-blue-dragon` → **Sonic Boom**: *"…**10-ft-radius sphere selection advisory — single armed target resolves**; GM picks targets…"*

All six URLs were live-confirmed this run (expanded-card `innerText` captured; per-element text-node splitting accounted for).

### Expected behavior
Player-facing prose contains game content plus genuine GM-adjudication guidance ("…is GM-enforced", "GM picks targets"). Engine-implementation notes — how the app models a condition as a "mechanical marker", the absence of an "automatic-control subsystem" / "movement-distance producer", and the "selection advisory / single armed target resolves" target-resolution model — do not belong in rendered text. The upstream strip's own catalog (`bug-upstream-monster-internal-metadata-leaks.md` → Resolution, "STRIPPED" bullet) already lists both **"charmed/paralyzed is the mechanical marker" engine notes** and the **"no X producer"** family as stripped classes.

### Actual behavior
Nine residual values across six monsters render the engine fragments as if they were game text. Script-derived census over `public/data/monsters.json` (rendered prose fields `description` / `save_effect` / `duration_note` / `advisory_message`; `automation` and `te_grants` subtrees excluded — they are never rendered):

| Fragment class | Count | Monsters (field path) |
|---|---|---|
| `mechanical marker` | 4 | succubus (`actions[2].save_effect`), adult-silver-dragon (`legendary_actions[1].save_effect`), adult-red-dragon (`legendary_actions[1].save_effect`), ancient-red-dragon (`legendary_actions[1].save_effect`) |
| `producer` ("no movement-distance producer") | 1 | adult-black-dragon (`legendary_actions[3].description`) |
| `selection advisory` + `armed target resolves` | 2 + 2 | adult-black-dragon (`legendary_actions[2].description`), adult-blue-dragon (`legendary_actions[2].description`) |

Distinct monsters: **6** (adult-black-dragon, adult-blue-dragon, adult-red-dragon, adult-silver-dragon, ancient-red-dragon, succubus). The succubus value carries TWO fragments in one parenthetical ("charmed is the mechanical marker; no automatic-control subsystem").

Why these are residuals, not keeps: the `904314a` Resolution's "KEPT (genuine)" and "KEPT (boundary judgment)" sets (lines 101–102) do **not** list "mechanical marker", "producer", "automatic-control subsystem", "selection advisory", or "armed target resolves" — and the "STRIPPED" set (line 100) explicitly names "charmed/paralyzed is the mechanical marker" and "no X producer". These fragments ride inside sentences that ALSO contain a kept "GM-enforced" phrase, which is the likely reason the fragment-level replacement rules skipped them (the kept phrase anchored the sentence, so the engine parenthetical was never matched).

### Likely location
Confident: `public/data/monsters.json` (data defect — the app renders what the data says; `MonsterActionDetails` / `MonsterRays` / `renderDescription` behave as designed). **Upstream data fix — belongs in dnd-campaign-suite.** This is a follow-up gap to `904314a`, not a new defect class.

### Suggested fix
Upstream, in dnd-campaign-suite `public/data/monsters.json`, remove ONLY the engine fragments (keep the surrounding GM-enforced sentences):
- succubus Charm: `(charmed is the mechanical marker; no automatic-control subsystem)` → delete the parenthetical (keep "…domination and command-control are GM-enforced.").
- adult-silver-dragon Chill: `(paralyzed is the mechanical marker)` → delete (keep "…concentration and duration are GM-enforced for monsters.").
- adult-red-dragon / ancient-red-dragon Commanding Presence: `(charmed is the mechanical marker)` → delete the parenthetical; KEEP "Command 1-round duration is advisory (GM clears the charmed marker after the target's next turn)." (GM guidance, out of scope here).
- adult-black-dragon Pounce: `; no movement-distance producer` → delete (keep "movement advisory — GM moves the token" if the owner considers that GM register; at minimum remove "no movement-distance producer").
- adult-black-dragon Frightful Presence / adult-blue-dragon Sonic Boom: `selection advisory — single armed target resolves;` → delete the engine clause (keep "GM picks targets").

Then here: `npm run sync-data` (+ `sync-data:check` drift=0) → commit the synced result → re-verify the six cards. **Lock:** extend the existing `scripts/check-data-quality.mjs` `internal-metadata-leak` rule (added by `a6d66e6`) with patterns `\bmechanical marker\b`, `\bproducer\b` (rendered-prose scope, `automation`/`te_grants` still skipped), and optionally `armed target resolves` / `selection advisory` — mirroring the `checkDiceNotationTypos` structure. Verify the new patterns fire on a synthetic bad value and produce 0 findings on the synced corpus.

### Severity
Minor UX issue — cosmetic/content-quality defect on 6 cards (four iconic dragons + succubus); no functional, filtering, or data-integrity impact (structured fields are correct; only prose strings carry the residual fragments). Companion follow-up to `resolved/bug-upstream-monster-internal-metadata-leaks.md`; consolidated into one file so the upstream fix ships in a single sync loop.