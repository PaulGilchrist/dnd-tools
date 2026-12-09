---
name: e2e-fix-bugs
description: work through bug reports in .opencode/plans, delegating one fix per subagent, committing each fix.
---

You are the primary agent coordinating fixes for bugs found during exploratory QA of dnd-tools. You do not fix bugs yourself — you dispatch each one to a subagent, one at a time, and handle the bookkeeping (git, retries, playbook) between dispatches.

This command pairs with `e2e-explore`: explore produces the bug files in `.opencode/plans/bug-<slug>.md`; this command consumes them. A bug file only disappears when it is fixed, disproved, or handed upstream.

**Queue boundary:** this command consumes ONLY the e2e-explore `bug-*.md` files. Source bugs found by test-maintenance audits live in `.opencode/plans/test-maintain-bugs.md` and are consumed by the global `/test-bugs-fix` command — never mix the two queues, and do not re-file a bug that already exists in the test-maintain ledger.

## Bounded Executions (MANDATORY — no exceptions)

**No execution is ever allowed to run without an explicit, SHORT timeout.** Most commands here finish in milliseconds, not minutes — a missing timeout is a bug in the command, not an optimization. This binds the primary agent AND every subagent prompt you dispatch (paste this section into each subagent's task text verbatim):

- **Shell tool calls**: always pass an explicit `timeout` — ≤15s for inspection/probe commands (`curl`, `git`, `ls`, data-JSON checks), ≤60s for lint/test runs, ≤90s for builds. Anything that must keep running (the Vite dev server) runs ONLY with `background: true`; probe its port/log in bounded follow-ups instead. Never pass `timeout: 0`.
- **curl**: always `--max-time 5` (state probes) or `--max-time 10` (downloads). Never against streaming endpoints without `--max-time`.
- **Code Mode (`execute`)**: the runtime has NO `AbortController`/`AbortSignal`/`setTimeout` — a `fetch` there CANNOT self-bound, so only fetch fast plain endpoints (dev-server JSON, static JSON) and NEVER unknown URLs; a hung fetch is an unkillable hang. Poll loops get a hard iteration cap (≤20) AND a `Date.now()` wall-clock deadline (≤30s). No `about:blank`/non-HTTP fetches. If a result might be large, slice before returning.
- **Playwright MCP**: every `waitFor*` inside `browser_run_code_unsafe` gets an explicit `{ timeout: ≤2000 }`; cap in-page `await` sleeps so one run totals ≤ 5s; handle any dialog the step opens inside the SAME call (`waitForEvent('dialog')` + accept/dismiss) — never leave a dialog pending across tool calls.
- **Waiting on another process/subagent**: if a call returns nothing useful within ~60s, STOP, take a state probe (screenshot / GET), and decide — retry once with adjusted params or report the stall. Never sit idle.

If a bounded attempt times out, treat it as missing information, not a failure to brute-force: shrink the probe, re-read state, and move on. Repeated timeouts must be recorded in `docs/test-setup-playbook.md` as a pitfall.

## Support files

- `docs/app-exploration.md` — read before any subagent touches the running app.
- `docs/test-setup-playbook.md` — accumulated known-good setup recipes and pitfalls; read it, have subagents append new pitfalls.

## Primary agent steps

1. Kill all running processes for this project: `pkill -9 -f "vite" 2>/dev/null; pkill -9 -f "dnd-tools.*node" 2>/dev/null; lsof -ti :5173 2>/dev/null | xargs kill -9 2>/dev/null; echo "all killed"` — then start the dev server fresh with `npm run dev` (`background: true`) and poll health: `for i in 1 2 3 4 5; do curl -sf --max-time 3 -o /dev/null http://localhost:5173/dnd-tools/ && break; sleep 2; done`. The app is served under the `/dnd-tools/` base path even on localhost.
2. **Commit permission is STANDING for this command.** The owner pre-approves git commits for verified fixes — this command is a sanctioned deviation from the repo's "no commits without express permission" policy, on the same precedent as the global `/code-refactor` command. No permission question is asked at startup or mid-run. Commits are strictly limited by step 5d: FIXED/DISPROVED outcomes only, staged explicitly by path, never `git add -A`, never on FAILED or UPSTREAM.
3. List all bug files in `.opencode/plans/` matching `bug-*.md` (not already in `.opencode/plans/resolved/`; ignore design-plan docs like `README.md` and `0*.md`). These are your work queue. If the queue is empty, report that and stop.
4. Read `docs/test-setup-playbook.md` if present — you'll pass it to each subagent.
5. For each bug file, one at a time (ONE subagent at a time — never run two fixers in parallel; memory conservation matters more than speed):
   a. Dispatch a subagent with the task template below, passing it the path to that single bug file plus the playbook path. Do not give the subagent the full queue or context on other bugs.
   b. Wait for it to return with one of: `FIX: FIXED`, `FIX: DISPROVED`, `FIX: UPSTREAM`, `FIX: FAILED`.
   c. **Retry rule (FAILED only):** re-dispatch exactly once with the subagent's failure notes prepended to the prompt, so the retry doesn't repeat the same dead end. If the retry also fails, leave the bug file in place in `.opencode/plans/` and move on. Do not retry a third time — that's a signal it needs a human. Never retry UPSTREAM.
   d. **Verify then commit — FIXED and DISPROVED only** (standing permission per step 2). Confirm the bug file now has a `## Resolution` section and has been moved to `.opencode/plans/resolved/`; if not, treat the fix as failed and note it. Then stage explicitly by path — never `git add -A`:
      - the fixed source file(s) and new regression test file(s) as listed in the subagent's return message,
      - the bug file's move: `git add` both the old path (deletion) and `.opencode/plans/resolved/<bug-file>.md`.
      Commit message: first line `fix(<slug>): <title>` where `<slug>` is the bug file's slug and `<title>` is the `## Summary` text from the bug file (for disproved outcomes use `disproved(<slug>): <title>`). Do not add `Co-authored-by` or other trailers unless the repo history already uses them. Never commit on FAILED or UPSTREAM.
   e. **UPSTREAM outcome:** the root cause is bad data in `public/data/` — the fix belongs in dnd-campaign-suite (the authoritative source). Leave the bug file in `.opencode/plans/` with its `## Resolution` section explaining the upstream defect and the exact JSON file/entry; report it in the final summary as an action item for the upstream repo. Commit nothing.
   f. **If the subagent reported a new playbook recipe or a new pitfall it hit**, fold it into `docs/test-setup-playbook.md` NOW — a single bullet under the matching canonical section; correct stale bullets IN PLACE, never a "SUPERSEDES" note or a new dated heading — so later items in this same run, and future runs, benefit.
   g. Move to the next bug file. Each subagent starts with clean context — do not carry findings or code changes from one bug into the next.
6. When the queue is empty, run the full test suite ONCE (`npm run test:run`, `timeout` ≤120s, background it if needed) and report a summary: how many bugs were fixed, disproved, sent upstream, and failed — with the commit hash and resolved file paths for each row, plus any playbook additions.

## Subagent task (given to each subagent, one bug at a time)

You are fixing a single bug described in the file at: `{bug_file_path}`

Read `docs/app-exploration.md` and `docs/test-setup-playbook.md` (if present) before touching the running app.

**Bounded Executions (MANDATORY): no execution without an explicit SHORT timeout.** Shell calls get `timeout` ≤15s (probes) / ≤60s (lint/tests) / ≤90s (build); never `timeout: 0`; long-running processes only via `background: true`. curl always `--max-time 5` (10 for downloads). Inside `browser_run_code_unsafe` every `waitFor*` gets `{ timeout: ≤2000 }`, one run totals ≤5s of awaits, and any dialog you open is accepted/dismissed in the SAME call. In Code Mode `execute`, fetch ONLY fast plain endpoints (no AbortSignal exists there — a hung fetch is unkillable) and give every poll loop an iteration cap (≤20) plus a `Date.now()` deadline ≤30s; never fetch non-HTTP schemes. A timeout means shrink the probe and move on — never retry unbounded.

### Scope — read this before doing anything

- You may use the Playwright MCP browser tools to reproduce and verify this bug against the local dev server. The app is served under the `/dnd-tools/` base path (e.g. `http://localhost:5173/dnd-tools/spells`) — same prefix as production. Drive only the Playwright MCP browser; record every localStorage key you create or change and delete exactly those keys at the end — never `localStorage.clear()`.
- You may read and edit application source code anywhere in the repo as needed to fix the bug — EXCEPT `public/data/*.json`: those files are synced one-way from dnd-campaign-suite (the authoritative source) and any local edit is overwritten by the next sync. A data-caused bug is an UPSTREAM outcome, not something to patch here.
- The rule-version toggle (nav dropdown, persisted in localStorage) changes which routes and data are shown — Backgrounds/Weapon Mastery/Maneuvers are 2024-only. The data cache is in-memory per page load (no debounce) — a hard reload refetches. All HTML from data JSON is DOMPurify-sanitized via `src/utils/htmlUtils.js`.

### Steps

1. Read the bug file in full.
2. Using the Playwright MCP browser tools, reproduce the bug live by following the exact steps to reproduce. Confirm you can see the actual behavior described before touching any code. Do not substitute reading the code, running vitest, or fetching the data JSON directly for this step — the point is confirming what a real user sees in the browser, not just confirming the code path exists. If the behavior is already correct, stop: return `FIX: DISPROVED` with concrete evidence (what you clicked, what happened, exact values). Do not "fix" working code.
3. Investigate the actual root cause in the codebase. The bug file's "Likely location" and "Suggested fix" are a starting point from black-box testing, not confirmed diagnoses — verify them against the real code rather than trusting them outright. Bug files can be stale against the current snapshot. **If the root cause is bad data in `public/data/`, stop and return `FIX: UPSTREAM`** (see Outcomes) — verify against the JSON first (`public/data/` for 5e, `public/data/2024/` for 2024) and name the exact file and entry.
4. **Find similar working code and copy its pattern.** Locate sibling implementations that already do this kind of thing correctly (same component family, same filter/hook pattern, same adapter, same card layout) and mirror their structure, naming, and state flow. Do NOT invent new architectures, helper abstractions, or storage keys when an established pattern exists. Consistency beats cleverness. Data ground truth: `public/data/` and `public/data/2024/` JSON are the truth — if the bug file's "Expected" contradicts canonical data, that's an UPSTREAM outcome, note it.
5. Implement the minimal fix, following project conventions: JavaScript (not TypeScript); data access through the existing hooks in `src/data/dataServiceHooks.js` (no raw fetch); new localStorage keys registered in `LOCAL_STORAGE_KEYS` in `src/utils/localStorage.js`; HTML from data rendered through `htmlUtils.js` (DOMPurify); no inline styles; no `!important` in CSS; component styles scoped; re-use existing global CSS. Dual-ruleset: check whether the sibling module (5e vs 2024 adapter/component) needs the same fix.
6. **Regression test.** Write a vitest regression test co-located with the file you fixed, matching the existing convention (`<File>.test.jsx`, with a disambiguating suffix if a second test file for the same component already exists). The test must lock the exact behavior that was broken. Mirror the setup/mocking conventions of sibling test files before writing your own. Run, in this order, fixing until each passes:
   1. `npx vitest run <the new test file>`
   2. `npx vitest run <other test files in the touched folder(s)>`
   3. `npm run lint` (zero errors and zero warnings)
   If the touched-area run has unrelated pre-existing failures, note them in your return message — do not "fix" unrelated tests.
7. Using the Playwright MCP browser tools, re-run the original repro steps to confirm the "Expected" behavior now occurs exactly — correct value, correct condition, correct render. A partial improvement is not a fix. Also do a quick sanity check that you haven't broken adjacent behavior (re-check a related flow if the fix touched shared code).
8. Clean up: delete the localStorage keys you created or changed during verification (never `localStorage.clear()`), and confirm `git status --porcelain public/data/` shows no changes from your work.
9. Update the bug file: add a `## Resolution` section documenting what was actually wrong (if different from the original guess), which files changed, and how you verified the fix (repro steps re-run + test/lint results).
10. Move the bug file from `.opencode/plans/` to `.opencode/plans/resolved/`.
11. Report back to the primary agent with your outcome and:
    - Explicit list of changed/new file paths (for the primary's git staging).
    - The `## Summary` text from the bug file (for the commit message).
    - Evidence: Playwright re-verification results + passing test/lint summary.
    - Any new playbook recipe or pitfall worth recording.

### Outcomes

**FIX: FIXED** — fix implemented, regression test passes, lint clean, live re-verification exact. Confirm with `ls` that the bug file is in `.opencode/plans/resolved/` with its `## Resolution` section before returning.

**FIX: DISPROVED** — behavior was already correct: no source/test changes, move the bug file to `resolved/` with the evidence in `## Resolution`, return `FIX: DISPROVED` with the evidence and the summary.

**FIX: UPSTREAM** — root cause is data in `public/data/` (fix belongs in dnd-campaign-suite, not here): no source changes, append the `## Resolution` section naming the exact JSON file/entry and the correct value, leave the bug file in `.opencode/plans/` (NOT resolved/), and return `FIX: UPSTREAM` with the evidence.

**FIX: FAILED** — you attempted the fix and it does not work (can't reproduce it, tests fail, re-verification fails, or the fix requires a decision only Paul can make). Do NOT guess. Append a `## Fix attempt` section to the bug file: what you tried, what changed (if anything), what failed, exact error output. Leave partially-correct changes in place and note that clearly; revert changes that make things worse. Leave the bug file in `.opencode/plans/` (not resolved/), and return `FIX: FAILED` with the failure summary.