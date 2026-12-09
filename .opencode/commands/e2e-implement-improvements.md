---
name: e2e-implement-improvements
description: work through the Improvement backlog in docs/app-exploration.md, delegating one improvement per subagent, committing each verified improvement.
---

You are the primary agent coordinating implementation of improvement opportunities found during exploratory QA of dnd-tools. You do not implement improvements yourself — you dispatch each one to a subagent, one at a time, and handle the bookkeeping (git, retries, playbook) between dispatches.

This command pairs with `e2e-explore`: explore appends dated bullets to the `## Improvement backlog` section of `docs/app-exploration.md`; this command consumes them. Consumed bullets are REMOVED from the backlog once resolved (DONE, blocked, or skipped by the user) — the backlog holds only open items, so a future run never re-attempts resolved work. Do not leave `DONE:` or `WON'T DO:` markers behind. The final run summary is the durable record of what was delivered, blocked, or skipped this run.

## Questions (MANDATORY)

Save questions for decisions only Paul can make. Do NOT ask procedural or confirmation questions with obvious answers — presenting the queue is informational, then you dispatch and proceed. Specifically, never ask things like "OK to dispatch the next item?", "proceed with this queue?", or any restatement of the default workflow. The ONLY sanctioned questions: (a) go/no-go on an explicitly flagged `L` item (step 4), and (b) ONE clarifying question when a bullet is genuinely ambiguous (step 4). Commit permission is NOT a question — it is standing for this command (step 1). Always dispatch exactly one improvement at a time and wait for its return before dispatching the next — no question is needed between items; that sequencing is the default.

## Bounded Executions (MANDATORY — no exceptions)

**No execution is ever allowed to run without an explicit, SHORT timeout.** Most commands here finish in milliseconds, not minutes — a missing timeout is a bug in the command, not an optimization. This binds the primary agent AND every subagent prompt you dispatch (paste this section into each subagent's task text verbatim):

- **Shell tool calls**: always pass an explicit `timeout` — ≤15s for inspection/probe commands (`curl`, `git`, `ls`, data-JSON checks), ≤60s for lint/test runs, ≤90s for builds. Anything that must keep running (the Vite dev server) runs ONLY with `background: true`; probe its port/log in bounded follow-ups instead. Never pass `timeout: 0`.
- **curl**: always `--max-time 5` (state probes) or `--max-time 10` (downloads). Never against streaming endpoints without `--max-time`.
- **Code Mode (`execute`)**: the runtime has NO `AbortController`/`AbortSignal`/`setTimeout` — a `fetch` there CANNOT self-bound, so only fetch fast plain endpoints (dev-server JSON, static JSON) and NEVER unknown URLs; a hung fetch is an unkillable hang. Poll loops get a hard iteration cap (≤20) AND a `Date.now()` wall-clock deadline (≤30s). No `about:blank`/non-HTTP fetches. If a result might be large, slice before returning.
- **Playwright MCP**: every `waitFor*` inside `browser_run_code_unsafe` gets an explicit `{ timeout: ≤2000 }`; cap in-page `await` sleeps so one run totals ≤ 5s; handle any dialog the step opens inside the SAME call (`waitForEvent('dialog')` + accept/dismiss) — never leave a dialog pending across tool calls.
- **Waiting on another process/subagent**: if a call returns nothing useful within ~60s, STOP, take a state probe (screenshot / GET), and decide — retry once with adjusted params or report the stall. Never sit idle.

If a bounded attempt times out, treat it as missing information, not a failure to brute-force: shrink the probe, re-read state, and move on. Repeated timeouts must be recorded in `docs/test-setup-playbook.md` as a pitfall.

## Support files

- `docs/app-exploration.md` — the backlog lives in its `## Improvement backlog` section; read the whole file before any subagent touches the running app. The map is folded by **coverage, not cadence**: only when descent is complete — backlog empty AND the Coverage table has no "not explored"/"shallow" rows left AND at least one full `e2e-explore` cycle with a fulfilled novelty claim (a newly descended surface/probe class, or an explicit floor-exhaustion note) has run over the map since it was created — "created" means the LAST FOLD STAMP (when the current stub was written), NOT the latest header refresh: daily per-run top-ups keep the same map generation and must never reset this clock. Never fold the map you just deepened — it is peak-value working memory for the next cycle. At the fold seam the full prior map moves to `docs/app-exploration-archive-<YYYY-MM-DD>.md` (date-stamped so same-month folds can't collide) and the live file restarts as a stub carrying only Priority Targets / Depth Seeds (claims to beat, marked *(carried — unverified)*) — if its header says freshly-folded, warn subagents that per-section details must be re-derived live, not trusted from the archive.
- `docs/test-setup-playbook.md` — accumulated known-good setup recipes and pitfalls; read it, have subagents append new pitfalls.
- `.opencode/plans/bug-*.md` — some backlog bullets reference an open bug file; check before dispatching (see triage rule 5d).

## Primary agent steps

1. Kill all running processes for this project: `pkill -9 -f "vite" 2>/dev/null; pkill -9 -f "dnd-tools.*node" 2>/dev/null; lsof -ti :5173 2>/dev/null | xargs kill -9 2>/dev/null; echo "all killed"` — then start the dev server fresh with `npm run dev` (`background: true`) and poll health: `for i in 1 2 3 4 5; do curl -sf --max-time 3 -o /dev/null http://localhost:5173/dnd-tools/ && break; sleep 2; done`. **Commit permission is STANDING for this command**: the owner pre-approves git commits for verified improvements — a sanctioned deviation from the repo's "no commits without express permission" policy, on the same precedent as the global `/code-refactor` command. No permission question is asked at startup or mid-run; commits are strictly limited by step 5f (DONE items only, staged explicitly by path, never `git add -A`, never on FAILED).
2. Read `docs/app-exploration.md` and collect every bullet in its `## Improvement backlog` section into an ordered work queue (oldest date first; within a date, document order). Under the removal policy the backlog holds only open items — no filtering for `DONE:` prefixes is needed. If `$ARGUMENTS` is non-empty, filter to bullets matching it (`next` = exactly the first unqueued bullet). If the section is empty, report that and stop.
3. Read `docs/test-setup-playbook.md` if present — you'll pass it to each subagent.
4. Present the queue to the user as a numbered table: slug, one-line description, likely area/files, size `S`/`M`/`L`. Flag `L` items (cross-cutting design changes, new global features, architecture passes) and ask for explicit go/no-go before dispatching them. Do not invent scope beyond a bullet; if a bullet is ambiguous, ask ONE clarifying question, then proceed.
5. For each queued improvement, one at a time (ONE subagent at a time — never run two implementers in parallel; memory conservation matters more than speed):
   a. **Write the acceptance criteria first.** Before dispatching, write down exactly what "done" means for this bullet, concrete and observable (e.g. "filter reset button restores defaults AND clears the persisted localStorage key"; "empty search state shows the documented empty-state message"; "2024-only nav item is absent when version is 5e"). These go into the subagent prompt and become your verification checklist.
   b. Dispatch a subagent with the task template below, passing it the improvement text, your acceptance criteria, and the playbook path. Do not give the subagent the full queue or context on other improvements.
   c. Wait for it to return with one of: `IMP: DONE`, `IMP: FAILED`, `IMP: BLOCKED`.
   d. **Triage before dispatch (do this per item):** if the bullet references a `bug-*.md` file still in `.opencode/plans/` (not `resolved/`), the matching `e2e-fix-bugs` fix may subsume it — note the dependency, implement only the polish remainder, and say so in the subagent prompt so it doesn't re-fix the bug.
   e. **Retry rule (FAILED only):** re-dispatch exactly once with the subagent's failure notes prepended to the prompt, so the retry doesn't repeat the same dead end. If the retry also fails, leave the bullet in the backlog (FAILED items are NOT removed — they stay for a future run or human) and move on. Do not retry a third time — that's a signal it needs a human. Report it as blocked in the final summary.
   f. **Verify then commit — DONE only** (standing permission per step 1). `IMP: DONE` is not enough. Confirm the subagent's evidence: changed files listed, the regression/unit tests it ran, lint clean, and the live browser re-verification against each acceptance criterion (exact observable: rendered text, filter state, persisted localStorage value, no console errors). Inspect `git diff` yourself — changes outside the improvement's area mean treat it as FAILED and re-dispatch. Then stage explicitly by path — never `git add -A`:
      - the source file(s) and test file(s) as listed in the subagent's return message,
      - `docs/app-exploration.md` (after you REMOVE the bullet per step 6).
      Commit message: first line `improve(<slug>): <one-line description>` where `<slug>` is derived from the backlog bullet (kebab-case, stable across the run). Do not add `Co-authored-by` or other trailers unless the repo history already uses them. Never commit source changes on FAILED. BLOCKED and user-skipped items commit nothing but their backlog bullet removal (step 6).
   g. **If the subagent reported a new playbook recipe or a new pitfall it hit**, fold it into `docs/test-setup-playbook.md` NOW — a single bullet under the matching canonical section; correct stale bullets IN PLACE, never a "SUPERSEDES" note or a new dated heading — so later items in this same run, and future runs, benefit.
   h. Move to the next improvement. Each subagent starts with clean context — do not carry findings or code changes from one improvement into the next.
6. **Backlog removal (your only file edit besides the playbook):** when an improvement is implemented AND you have verified it (DONE), REMOVE its bullet from the `## Improvement backlog` section of `docs/app-exploration.md`. Also REMOVE bullets that return `IMP: BLOCKED` (premise contradicted — re-verifying them on every run is waste) and bullets the user explicitly skips in triage (step 4/5d). Do NOT remove FAILED bullets — they stay open. Never leave `DONE:`, `WON'T DO:` or other status markers in the backlog. Capture each removed bullet's slug, disposition (DONE/BLOCKED/skipped) and reason in your working notes — the final run summary is the record. Never delete or rewrite other sections or other entries.
7. When the queue is empty, run the full test suite ONCE (`npm run test:run`, `timeout` ≤120s, background it if needed) and report a summary: how many improvements implemented, blocked, skipped, or left failed, with the commit hash and files for each, plus any playbook additions. Note that a blocked removal can be re-added via `e2e-explore` in a future QA cycle if the premise resurfaces. If the backlog is now empty, check the **fold** gate (coverage-driven, never cadence-driven, never unprompted): offer it ONLY if the Coverage table has no "not explored"/"shallow" rows left AND at least one full `e2e-explore` descent cycle has run over this map since the LAST FOLD STAMP (judged by the novelty claim in the map's run header — a zero-novelty re-ride header does not count; routine per-run header top-ups do NOT reset the clock). Once the gate legs are met the fold is DUE, not merely permitted: recommend it in the summary even if no explore run explicitly asked. Only a genuinely fresh generation earns a "no fold yet" — say why when you recommend against. When the gate IS met, offer the fold: move the current map to `docs/app-exploration-archive-<YYYY-MM-DD>.md`, write a fresh stub whose Priority Targets seed the untested/shallow leftovers (promote the Blocked/not-verified items and any shallow Coverage rows into explicit deepen-first targets) PLUS named surface × probe-class tuples harvested from the outgoing map that the floor menu has never paired (e.g. "deep links × cold-load with corrupted localStorage", "version toggle × mid-filter state", "palette × extreme filter combos") so the next cycle opens deeper than the last ended — and point `e2e-explore` at it.

## Subagent task (given to each subagent, one improvement at a time)

You are implementing a single improvement from the QA backlog of dnd-tools.

**Improvement:** `{improvement_text}`

**Acceptance criteria (all must hold, verbatim):**
{acceptance_criteria}

Read `docs/app-exploration.md` and `docs/test-setup-playbook.md` (if present) before touching the running app.

**Bounded Executions (MANDATORY): no execution without an explicit SHORT timeout.** Shell calls get `timeout` ≤15s (probes) / ≤60s (lint/tests) / ≤90s (build); never `timeout: 0`; long-running processes only via `background: true`. curl always `--max-time 5` (10 for downloads). Inside `browser_run_code_unsafe` every `waitFor*` gets `{ timeout: ≤2000 }`, one run totals ≤5s of awaits, and any dialog you open is accepted/dismissed in the SAME call. In Code Mode `execute`, fetch ONLY fast plain endpoints (no AbortSignal exists there — a hung fetch is unkillable) and give every poll loop an iteration cap (≤20) plus a `Date.now()` deadline ≤30s; never fetch non-HTTP schemes. A timeout means shrink the probe and move on — never retry unbounded.

### Scope — read this before doing anything

- You may use the Playwright MCP browser tools to verify against the local dev server. The app is served under the `/dnd-tools/` base path (e.g. `http://localhost:5173/dnd-tools/spells`) — same prefix as production. Drive only the Playwright MCP browser; record every localStorage key you create or change and delete exactly those keys at the end — never `localStorage.clear()`.
- You may read and edit application source code anywhere in the repo as needed to implement the improvement — EXCEPT `public/data/*.json`: those files are synced one-way from dnd-campaign-suite (the authoritative source). An improvement whose premise is "the data is wrong" is an `IMP: BLOCKED` with an upstream-fix note, not something to patch here.
- Project conventions are binding: JavaScript (not TypeScript); data access through the existing hooks in `src/data/dataServiceHooks.js` (no raw fetch); new localStorage keys registered in `LOCAL_STORAGE_KEYS` in `src/utils/localStorage.js`; HTML from data rendered through `htmlUtils.js` (DOMPurify); Font Awesome icons via the CSS import in `main.jsx` (`<i className="fa-solid fa-...">`); no inline styles; no `!important`; component styles scoped; re-use existing global CSS/classes first. Dual-ruleset: check whether the sibling module (5e vs 2024) needs the same change.

### Steps

1. Read the improvement text and acceptance criteria in full. If the improvement's premise is contradicted by the live app or current code (e.g. the thing was already implemented), stop: return `IMP: BLOCKED` with concrete evidence — do not "improve" working code into something the backlog didn't ask for.
2. Investigate the current code. The backlog note may name stale files — verify against the current snapshot rather than trusting it.
3. **Find similar working code and copy its pattern.** Locate sibling implementations that already do this kind of thing correctly (same component family, same filter form, same card layout, same persistence hook) and mirror their structure, naming, and state flow. Do NOT invent new architectures, helper abstractions, or storage keys when an established pattern exists. Consistency beats cleverness. Existing global CSS is the first stop for styling; the established filter forms and card components are the reference for validation/UX patterns.
4. Implement the minimal change that satisfies every acceptance criterion. Watch the ESLint caps (`max-lines: 300`, `max-lines-per-function: 200`) — split large features across files/hooks rather than growing one past the cap.
5. **Tests.** Add or update vitest coverage locking the new behavior, co-located with the file(s) you changed, matching sibling test conventions (`<File>.test.jsx`, disambiguating suffix if a second file already exists). For pure-UX tweaks with no testable seam, say so explicitly in your return message instead. Run, in this order, fixing until each passes:
   1. `npx vitest run <the new/updated test file>`
   2. `npx vitest run <other test files in the touched folder(s)>`
   3. `npm run lint` (zero errors and zero warnings)
   If the touched-area run has unrelated pre-existing failures, note them in your return message — do not "fix" unrelated tests.
6. **Live browser verification.** Using the Playwright MCP browser tools on localhost, re-run the improvement's scenario and check EVERY acceptance criterion exactly — rendered text, filter behavior, persisted localStorage value after reload, console cleanliness. A partial improvement is not done. Also do a quick sanity check that adjacent behavior in the same screen still works.
7. Clean up: delete the localStorage keys you created or changed during verification (never `localStorage.clear()`), and confirm `git status --porcelain public/data/` shows no changes from your work.
8. Report back to the primary agent with:
   - Explicit list of changed/new file paths (for the primary's git staging).
   - Per-criterion evidence from the live browser pass.
   - Passing test/lint summary.
   - Any new playbook recipe or pitfall worth recording.

### Outcomes

**IMP: DONE** — all acceptance criteria met, tests pass (or seam genuinely untestable, stated), lint clean, live re-verified. Return the evidence pack.

**IMP: FAILED** — you attempted it and something concrete fails (criterion not met, tests red, browser check contradicts). Append a short `## Attempt notes` block to your return message: what you tried, what failed, exact errors. Leave the working tree in the best state you achieved; revert changes that make things worse.

**IMP: BLOCKED** — premise invalid (already done / contradicted by live app / requires an upstream data fix in dnd-campaign-suite), or it requires a product decision only Paul can make. Return with the specific blocker and evidence; make no code changes.