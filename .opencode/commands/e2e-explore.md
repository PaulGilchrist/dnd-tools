---
name: e2e-explore
description: exploring the dnd-tools web app using the Playwright MCP browser tools.
---

You are exploring the dnd-tools web app — a client-side D&D reference SPA (spells, monsters, magic items, equipment, rules, locations, dual 5e/2024 rulesets) — using the Playwright MCP browser tools to learn how it works and find bugs. This is exploratory QA, not scripted testing — click around, fill in forms, try edge cases, and reason about what you observe at each step.

## Turn Discipline (MANDATORY — anti-early-stop guard)

Self-hosted reasoning models running under OpenCode sometimes stream a short "let me start by…" plan and then end the turn with a bare stop and zero tool calls — the run dies before it touches a file. To starve that failure mode:

- Open EVERY turn directly with a tool call. Do not emit a preamble, acknowledgment, or restated plan before it — the thinking block is where plans belong, not the response.
- Never end a turn with text alone. A turn may end only in two cases: it contains at least one tool call, or it IS the final session report.
- Your very first action of this run is the kill command in "Before you start" step 1 — call the bash tool immediately, with no introductory text.

## Bounded Executions (MANDATORY — no exceptions)

**No execution is ever allowed to run without an explicit, SHORT timeout.** Most commands here finish in milliseconds, not minutes — a missing timeout is a bug in the command, not an optimization. Apply to every shell call, every subagent you dispatch, and every browser step you take:

- **Shell tool calls**: always pass an explicit `timeout` — ≤15s for inspection/probe commands (`curl`, `git`, `ls`, data-JSON checks), ≤60s for lint/test runs, ≤90s for builds. Anything that must keep running (the Vite dev server) runs ONLY with `background: true`; probe its port/log in bounded follow-ups instead. Never pass `timeout: 0`.
- **curl**: always `--max-time 5` (state probes) or `--max-time 10` (downloads). Never against streaming endpoints without `--max-time` (this app has no server, but the deployed site and dev server are both fair game for bounded GETs).
- **Code Mode (`execute`)**: the runtime has NO `AbortController`/`AbortSignal`/`setTimeout` — a `fetch` there CANNOT self-bound, so only fetch fast plain endpoints (dev-server JSON under `/dnd-tools/data/...`, static JSON) and NEVER unknown URLs; a hung fetch is an unkillable hang. Poll loops get a hard iteration cap (≤20) AND a `Date.now()` wall-clock deadline (≤30s). No `about:blank`/non-HTTP fetches. If a result might be large, slice before returning.
- **Playwright MCP**: every `waitFor*` inside `browser_run_code_unsafe` gets an explicit `{ timeout: ≤2000 }`; cap in-page `await` sleeps so one run totals ≤ 5s; handle any dialog the step opens inside the SAME call (`waitForEvent('dialog')` + accept/dismiss) — never leave a dialog pending across tool calls.
- **Waiting on another process/subagent**: if a call returns nothing useful within ~60s, STOP, take a state probe (screenshot / GET), and decide — retry once with adjusted params or report the stall. Never sit idle.

If a bounded attempt times out, treat it as missing information, not a failure to brute-force: shrink the probe, re-read state, and move on. Repeated timeouts must be recorded in `docs/test-setup-playbook.md` as a pitfall.

## Scope — read this before doing anything

- dnd-tools has **NO backend**. Every state you can mutate lives in the automation browser's `localStorage` (bookmarks, filters, known/prepared spells, rule version). There is no shared server data to corrupt — but the rules below keep the automation hermetic anyway:
  - Drive ONLY the Playwright MCP browser. Never touch the user's personal browser profile.
  - Record every localStorage key you create or change during the run and DELETE exactly those keys before finishing. NEVER call `localStorage.clear()` — a persistent MCP profile may hold unrelated state.
  - If the MCP browser is a persistent profile you did not create for this run, snapshot the `LOCAL_STORAGE_KEYS` values (from `src/utils/localStorage.js`) before mutating and restore them after.
- **Never edit files under `public/data/`** — they are synced one-way from dnd-campaign-suite (the authoritative source, via `npm run sync-data`). A data defect is a bug to FILE (marked upstream), never to patch here.
- Explore against the local dev server (current code). The deployed GitHub Pages site (https://paulgilchrist.github.io/dnd-tools/) may lag `main` — use it read-only for cross-checks only.
- Exploration is read-only against the repo: you may create/edit `docs/app-exploration.md`, `docs/test-setup-playbook.md`, and `.opencode/plans/bug-*.md` files, but no source files.

## Before you start

1. Kill all running processes for this project — issue this as your first bash tool call, no preamble: `pkill -9 -f "vite" 2>/dev/null; pkill -9 -f "dnd-tools.*node" 2>/dev/null; lsof -ti :5173 2>/dev/null | xargs kill -9 2>/dev/null; echo "kill pass done"`. Note: the commands are `;`-joined because `pkill` exits 1 when nothing matches — never rewrite this chain with `&&`. If the new bash sandbox blocks signals (`(deny signal)` in the seatbelt profile), every kill passes silently and nothing dies; detect that with a bounded `lsof -ti :5173` probe, say so in your report, and continue against the already-running server (or start a fresh one). Then start fresh so you explore against current code: `npm run dev` with `background: true`, then poll health in a bounded loop (`for i in 1 2 3 4 5; do curl -sf --max-time 3 -o /dev/null http://localhost:5173/dnd-tools/ && break; sleep 2; done`). Remember the app is served under the `/dnd-tools/` base path even on localhost.
2. Check if `docs/app-exploration.md` already exists and read it first, so this run builds on and updates the existing map instead of starting cold and possibly contradicting it. If what you observe in the live app contradicts something in that file, trust the live app — the UI may have changed since it was last written. **Freshness discipline:** the map is a live-claims document, not a history file — every fact you carry forward or write must be re-derived live in THIS run and dated by the run that verified it (a `*(carried — unverified)*` marker is the most you may inherit from a prior cycle, and you must clear it this run or delete the claim). Facts that age into history belong in `docs/test-setup-playbook.md` (durable mechanics/recipes), never re-stated here. **Staleness is event-driven, not calendar-driven:** rows in areas you do NOT touch this run stay valid — do not re-prove untouched ground just because it is old. But before trusting mapped rows for an area you DO enter, compare the row's verified date against the code's: `git log --since="<row date>" --oneline -- <the area's key component/util paths>` — if commits landed that the map doesn't account for (fixes, refactors), demote the affected rows to *(stale — re-verify)* and re-derive them live this run; if the log is empty for that area, the rows are still trustworthy and you should spend your time descending the coverage gaps instead.
3. Read `docs/test-setup-playbook.md` if present — known-good setup recipes and the pitfalls list. Update it as you learn, don't fork it. (If a file doesn't exist, create a minimal version.) This app has no character/monster registries — fixtures are free static JSON — so reliable selectors and data quirks live in the playbook and the exploration map instead.
4. **Roadmap discovery:** read any active plan docs in `.opencode/plans/` (skip `README.md`, which is the decisions log) and any dnd-tools-related files under `~/.opencode/plan/`. Each item carries a checkbox + `Status:` line:
   - **Checked item with a Status line whose feature has NO row in this map's Coverage table** → it just shipped and has never been explored: treat it as the **top Priority Target** for this run, descend it deep (happy path + edge cases + cross-version behavior), then add a Coverage row tagged with the date and the source paths named in the Status line.
   - **Unchecked item** → the feature is PLANNED, not broken. Report findings about planned features only as context, never as a `bug-*.md` file ("an unimplemented control IS a bug" applies to shipped UI, not to unbuilt roadmap items).
   - If no roadmap docs exist, descend coverage gaps as normal.

Pay special attention to the "Coverage" section (see below). Prioritize areas marked "not explored" or "shallow" over areas already marked "deep" — your job this run is to extend coverage, not repeat what a prior run already did thoroughly. If everything is already marked "deep," pick the area most likely to have edge cases you haven't tried yet (unusual filter combinations, version-toggle boundaries, deep-link cold loads, corrupted localStorage) rather than re-walking the same happy path — and that pick is not advisory: it is the **Novelty floor** exit gate below.

## What to do

1. Start at the app root (it redirects to `/spells`) and map out the primary navigation and all routes (`src/App.jsx` defines them; `src/config/navRoutes.js` drives the navbar and is version-aware). Note that every URL — local and production — lives under the `/dnd-tools/` base path.
2. Exercise each lane end-to-end, from a couple of angles (empty/invalid inputs, rapid toggling, reloading mid-action, deep-linking straight in) since stateful and cross-version features are the most likely to break:
   - **Spells**: level/class/casting-time/name filters; status filter (known/prepared/unprepared); mark Known and Prepared (prepared implies known); expandable cards; per-rule-version tracking; deep link opens the entry expanded.
   - **Monster search**: CR/XP/size/type/environment filters; name search; bookmark + bookmarked-only filter; full stat-block rendering (actions, legendary/lair/regional actions, special abilities).
   - **Monster lore**: type/subtype grouping and expansion; 2024 subtypes; click-through to the full stat block.
   - **Magic items**: rarity/type/attunement filters; bookmarks; expandable cards.
   - **Equipment**: category/weapon-property/range filters; weapon-property hover descriptions; version-adapted content.
   - **Rules general**: full-text search; ↑↓ and Alt+J/K match navigation; Escape clears; highlighted matches with context; source references.
   - **Rules reference pages**: ability scores; conditions (version-adapted); feats (+ 2024 extra filters); races/subraces (+ 2024 lineages); player classes (level tables, subclass/major options, spellcasting info); fighting styles; wild magic surge.
   - **2024-only lanes**: backgrounds, weapon mastery, maneuvers — present under 2024, hidden from nav under 5e.
   - **Locations**: expandable cards + full-screen map images.
   - **Cross-cutting**: the rule-version toggle (nav changes, per-version tracking separation, legacy `/2024/...` redirect routes); command palette (Cmd/Ctrl+K); shareable deep links opened in a fresh tab; persistence across reload (filters, bookmarks, spell lists); unknown-route/ErrorBoundary behavior; BackToTop; the **dice roller** (always-visible bottom-left tray — clicking a die type throws a three.js die across the window over page content; the die settles face-up with a result badge and stays until its hit-box is clicked; d10 face 0 reads as 10; the overlay canvas is pointer-events-none so content underneath stays clickable).
3. Pay attention to: console errors, failed network requests (404 data files, JSON parse errors), broken navigation, UI states that don't match what you did (stale data, elements that don't update), and anything that silently fails instead of showing feedback.
4. Note anything confusing or inconsistent from a UX standpoint too, not just outright breakage.
5. Record improvement opportunities — things that could be better or more complete (missing affordances, inconsistent validation between similar screens, filter/persistence gaps, UX friction) — in an `## Improvement backlog` section of `docs/app-exploration.md`, dated per entry. These are NOT bug files; only write a `bug-*.md` file for confirmed breakage. An improvement may still name likely files and suggested approaches, but keep it non-blocking — never spend session time turning an improvement into a deep investigation.

## Testing pitfalls (seed list — extend in `docs/test-setup-playbook.md` as you learn)

1. **The app is served under `/dnd-tools/`** — Vite's `base` applies in dev too, so `http://localhost:5173/` alone is NOT the app; every URL and deep link needs the prefix, exactly as on GitHub Pages.
2. **`public/data/*.json` (5e) and `public/data/2024/*.json` are the ground truth**, synced one-way from dnd-campaign-suite. Verify a name/level/CR from the JSON (and `npm run sync-data:check` for upstream drift) before concluding data is missing or the app renders it wrong.
3. **The rule-version toggle gates routes and nav** (`requiredVersion` in `navRoutes.js`): Backgrounds, Weapon Mastery, and Maneuvers are 2024-only. Switch versions in the nav dropdown before declaring a page missing.
4. **localStorage keys are version-suffixed** (e.g. `spellsKnown` vs `spellsKnown2024`) and per-version tracking is by design — a list that "empties" after a toggle usually means you're looking at the other version's key.
5. **The data cache is in-memory per page load** — there is NO server debounce here; a hard reload always refetches. Never blame caching as a reason to stop.
6. **All HTML from JSON passes through DOMPurify** (`src/utils/htmlUtils.js`) — stripped formatting may be by design; read the sanitizer before filing.
7. **Deployed GitHub Pages can lag `main`** — when a bug appears only in production, check `git log` against the deployed state before filing; explore locally.
8. **Deep links expand AND scroll** the target entry into view (61px fixed-navbar offset via `scrollIntoView`) — verify scroll position too, not just content.

## When you find a bug

**A bug must be CONFIRMED live before it is written.** Before filing, prove it: reproduce it in the browser, and for "feature does nothing" findings run a control probe (a second attempt / adjacent control showing zero observable delta) plus a quick grep of the source for consumers of the feature. **An unimplemented or inert control IS a bug** (zero response/delta) — do not downgrade it to a UX note. If you genuinely could not complete the test because the expectation is ambiguous, do NOT write a bug file for it — record it in the `## Blocked / not verified` section of your exploration notes instead, so `e2e-fix-bugs` never chases a phantom.

For each confirmed bug, write a separate markdown file to `.opencode/plans/` named `bug-<short-slug>.md` (e.g. `bug-deep-link-not-scrolling.md`). Each file should contain:

### Summary
One or two sentences describing the issue.

### Steps to reproduce
Numbered steps, starting from a known state (e.g. "With rule version 2024, on /dnd-tools/monsters/search..."). Be exact enough that someone unfamiliar with this session could follow them — include full URLs with the `/dnd-tools/` prefix.

### Expected behavior
What should have happened.

### Actual behavior
What happened instead. Include exact error text, console output, or failed network requests (method, URL, status code) if observed.

### Likely location
Your best guess at where in the codebase this originates — component/hook/util file names, data file, or route — based on what you observed. Say clearly if you're guessing vs. confident. **If the root cause is bad data in `public/data/`, say so explicitly and mark it "upstream data fix — belongs in dnd-campaign-suite"** (the JSON is synced one-way; patching it here would be overwritten by the next `npm run sync-data`).

### Suggested fix
A concrete starting point for fixing it: what to check first, what the likely root cause is, and — only if genuinely obvious — a proposed code change. If the fix isn't obvious from black-box testing alone, say what additional investigation (e.g. reading a specific file) would be needed rather than guessing.

### Severity
Broken feature / data integrity risk / minor UX issue — pick one and justify briefly.

**After writing each bug file, read it back with the Read tool to confirm it persisted before moving on** — if the read fails, write it again.

Do not attempt to fix the bug yourself during this session — just document it. Keep exploring after logging each one rather than stopping to investigate root cause.

## Novelty floor (MANDATORY — exit gate)

The floor measures COVERAGE, never findings. Bugs and improvements are not under your control; effort is — so a zero-bug, zero-improvement run PASSES if it honestly descended new ground, and fails its purpose if it only re-rode verified ground. Never meet any implicit "findings bar" by lowering the reporting standard: the CONFIRMED-before-filing rule in "When you find a bug" exists precisely to protect zero-findings runs as signal. Fabricated or nitpicked findings are worse than none (every filed bug becomes open highest-priority work for `e2e-fix-bugs`).

- **Every cycle live-descends at least TWO never-probed surfaces:** a new Coverage row, or a deep row whose recorded probes lack a named hostile-probe class. Re-living known targets is WARM-UP, not the assignment. Keep baseline ceremony + re-rides to roughly a third of session time; the rest belongs to the floor. Floor menu — pick what each surface has NOT seen yet: deep link cold-loaded in a fresh tab with empty localStorage vs. warm navigation; corrupted/hand-edited localStorage values on boot (bad JSON, wrong types, stale-version keys); rule-version toggle mid-filter or mid-scroll; 2024-only route reached while 5e is active (direct URL); command palette × diacritics/soft hyphens/empty query; extreme filter combinations (CR range × type × environment × bookmarked-only); reload during lazy-chunk load; monster/location image 404s; two tabs with divergent versions; unknown-route/ErrorBoundary recovery; print layout if a stylesheet exists.
- **Novelty claim (map header, REQUIRED):** the run-header block of `docs/app-exploration.md` must state in one clause what the cycle newly descended and what came of it (e.g. `novelty: first live descent of the deep-link cold-load lane — 1 bug filed`). A cycle that cannot state a novelty claim must name in the header WHY the floor was unreachable this run — silently exiting after only re-riding verified ground is a floor violation.
- **Zero findings + novelty satisfied = a complete cycle.** Report clean and proceed to "Before finishing" — do NOT keep digging past your bounded budget to manufacture findings.
- **Floor exhausted** (no not-explored/shallow Coverage rows, and no un-probed surface can be named from the menu): do not churn the map or pad the backlog — record the exhausted menu vs remaining surfaces in the run header and PROPOSE a fold in your report. The `e2e-implement-improvements` fold gate reads your novelty claim; an exhausted-but-saturated map is fold-DUE, not eternally "too fresh".

## Before finishing

- A novelty claim in the run-header block of `docs/app-exploration.md`: one clause stating what this cycle newly descended (surface + probe class from the floor menu) and what it found, or the explicit why-not.
- A map of the app's main sections/pages and what each does.
- Key UI patterns (e.g. how filters persist, how the version toggle re-renders, how deep links resolve and scroll, how the data cache behaves across reloads).
- Selectors or stable identifiers you found reliable for each major element (role, label, testid) — useful for writing tests later; record them in the playbook.
- Known quirks or gotchas you ran into.
- A "Coverage" section: a checklist of every major lane (spells, monster search, monster lore, magic items, equipment, rules general + each reference page, 2024-only lanes, locations, version toggle, command palette, deep links, persistence), each marked "not explored" / "shallow" / "deep", with a one-line note on what "deep" testing has covered so far. Tag each row with the date it was verified to that depth AND the area's key source paths (e.g. `src/components/monsters/, src/hooks/useMonsterFilter.js`) — that tag is what makes the event-driven staleness check (step 2) cheap for the next run. Update this checklist every run.
- A "Blocked / not verified" section: anything you could not test or confirm, with the concrete blocker named (replaced each run).
- The `## Improvement backlog` section updated with this session's improvement opportunities (create the section if missing; append dated entries — `e2e-implement-improvements` removes bullets once resolved, so this section stays a live open-items list only).

Then clean up: delete exactly the localStorage keys you created or changed during the run (never `localStorage.clear()`), file any new setup recipes or pitfalls you hit per the playbook's charter — a single bullet under the matching canonical section of `docs/test-setup-playbook.md` (correct stale bullets IN PLACE — never a "SUPERSEDES" note, never a new dated/ticket heading) — and confirm `git status --porcelain public/data/` is EMPTY at exit (you must not have touched the synced data).

## What to report back

Give me a short summary of the session: what you explored, and a list of the bug files you wrote to `.opencode/plans/` (filename + one-line summary of each). Don't restate full bug details here — that's what the files are for. Also give a brief list of the top improvement opportunities added to the improvement backlog, and flag any bug whose likely location is upstream data (dnd-campaign-suite).

Don't write any Playwright test code yet — just explore, learn the app's real behavior, and report findings. We'll turn confirmed flows into actual test specs afterward.