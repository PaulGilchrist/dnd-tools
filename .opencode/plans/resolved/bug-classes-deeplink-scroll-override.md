# bug: classes deep link lands mid-card — child level-scroll effect overrides the lane scroll

### Summary
On `/rules/classes?index=<class>`, the target card expands correctly but the page lands with the card's header ~275–340px ABOVE the viewport: the lane's deep-link scroll (`PlayerClasses.jsx:31` → `scrollIntoView(shownCard)`) is issued first, then the expanded card's child components fire their own mount-time scroll effects (`PlayerClassLevels.jsx:28` → `scrollIntoView('level-' + shownLevel)` with the default `shownLevel=1`), and the LAST `window.scrollTo` wins — landing on the card's first level row instead of the card top.

### Steps to reproduce
1. Dev server, any rule version, navigate cold to `http://localhost:5173/dnd-tools/rules/classes?index=cleric`.
2. Wait ~3s (scroll settles). Measure `document.querySelector('.card.active').getBoundingClientRect().top`.
3. Repeat with `?index=bard`.
4. CONTROL: any other lane's deep link (e.g. `/dnd-tools/rules/races?index=dragonborn` under 2024, `/dnd-tools/spells?index=fire-bolt`) settles at `top === 61` — the app-wide convention (61px navbar offset).

### Expected behavior
The expanded class card lands at `rect.top === 61` like every other lane's deep link (the convention documented in the exploration map and testing pitfall #8: "deep links expand AND scroll the target entry into view — verify scroll position too").

### Actual behavior
- `?index=cleric`: settles stable at `top: -275`, `scrollY: 565` (card top at document y=290; card is 1596px tall, so the viewport shows the card's middle — header/title off-screen).
- `?index=bard`: settles stable at `top: -338`, `scrollY: 575` (card at document y=236).
- Both readings stable across 6 polls over 3.6s — not a mid-flight smooth scroll.
- Instrumented `window.scrollTo` (patched via `addInitScript`) captured 6 smooth-scroll calls on the cleric load: four `{top: 228.59}` (= 290 − 61, correct cleric target) and two `{top: 565.09}` (= 626 − 61, the `#level-1` div inside the expanded card). The two `level-1` calls fire LAST (t=654ms) and win.
- Caller attribution via component source: `PlayerClasses.jsx:31` (lane effect, ×2 under StrictMode double-mount) and `PlayerClassHeader.jsx:7` (`scrollIntoView(playerClass.index)` when `isExpanded`, ×2) produce the correct scrolls; `PlayerClassLevels.jsx:28` (`scrollIntoView(\`level-${shownLevel}\`)` gated on `shownLevel`, which defaults to 1 on mount of an expanded card) produces the wrong ones. `LevelSelector.jsx:7` (`scrollIntoView(shownLevel)` — bare level number) and `PlayerClassFeatures.jsx:9` (`scrollIntoView(0)` when `shownLevel === 0`) are additional mount-time scroll effects in the same family (the former targets a likely-nonexistent id; the latter is inert at the default level 1) — worth auditing together.
- SCOPE BOUND: ordinary click-to-expand is UNAFFECTED — clicking the Cleric card header on `/dnd-tools/rules/classes` expands it and settles at `top: 61` (the lane effect's scroll fires last in that commit order). The wrong landing is specific to COLD deep links, where the StrictMode double-mount interleaving lets the child `level-1` scroll fire last.

### Likely location
CONFIDENT (mechanism + exact conflicting call sites): `src/components/rules/player-classes/PlayerClassLevels.jsx:26-28` — the effect's own comment ("Every level div carries its own id; scrolling to the bare level number used to hit…") shows the id was fixed but the MOUNT-TIME firing was not. The effect exists so clicking a level button scrolls to that level's row, but it also runs when the card first mounts expanded from a `?index=` deep link, racing the lane-level scroll in `PlayerClasses.jsx:29-33`. Sibling effects in `LevelSelector.jsx:6-9`, `PlayerClassSubclasses.jsx:20-22`, `PlayerClassFeatures.jsx:8-11` share the pattern.

### Suggested fix
Gate the child components' scroll effects so they fire only for USER-initiated changes, not for the initial mount of an already-expanded card — e.g. a `useRef(false)` "hasMountRun" guard that skips the first effect invocation (or only scroll when the previous value differed from a user-set one). Alternative: remove the child effects entirely and scroll from the level-button/subclass onClick handlers directly (they already have the target value in hand). Whichever route, re-verify the click-to-level-row UX still scrolls, and add a regression test in the `PlayerClasses.deepLink` style: cold load `?index=<class>` → assert the LAST `window.scrollTo` call targets `cardTop - 61` (the instrumented-scrollTo pattern from this repro catches competing-caller regressions that a "was scrollIntoView called" assertion misses).

### Severity
Minor UX issue — the deep link DOES expand the target (content is present and reachable by scrolling up), no data risk; but it violates the app-wide 61px landing convention and leaves the user staring at the middle of an unidentifiable card after following a shared/bookmarked class link.

## Resolution

**Outcome: FIXED (2026-12-10).** The "Likely location" diagnosis was confirmed against the code; the repro's "any rule version" claim was stale (5e-only), and the suggested `useRef(false)` hasMountRun guard would NOT have worked (see below).

### What was actually wrong
- Confirmed: `PlayerClassLevels.jsx`'s effect fired `scrollIntoView('level-' + shownLevel)` on the mount of an already-expanded card (cold `?index=` deep link mounts expanded at the default `shownLevel=1` — a consequence of `9c4911a` replacing the props→state sync effect with lazy initializers). Its `setTimeout(300)` smooth scroll fired last among the competing deep-link scrolls and won, landing the card mid-viewport.
- **Version scope corrected:** the bug is **5e-only**. The repro step "any rule version" was wrong: under 2024 the lane renders `PlayerClass2024`, whose `PlayerClass2024LevelProgression` has NO scroll effect and whose `PlayerClass2024Majors` effect is truthy-gated (`shownMajor` defaults to `''`). Live control: 2024 `?index=cleric` settled at `rect.top 60.99` both before and after the fix.
- **Sibling audit (the "worth auditing together" effects):** `LevelSelector.jsx` (`scrollIntoView(shownLevel)` — bare level number; no element carries a bare-number id, production no-op) and `PlayerClassFeatures.jsx` (`scrollIntoView(0)` — id "0" does not exist, no-op) are dead leftovers of the old shared-id scheme; they cannot scroll and cannot contribute to the wrong landing (live instrumentation saw exactly two scroll targets: card top and `#level-1`). `PlayerClassSubclasses.jsx` / 2024 `Majors` effects are truthy-gated and never fire on a cold deep link (`shownSubclass`/`shownMajor` default to `''`). Left unchanged — they are no-ops, and the minimal fix stays in `PlayerClassLevels`.
- **Suggested fix correction:** a `useRef(false)` "skip the first invocation" guard does NOT work here — StrictMode's simulated unmount/remount preserves refs (same fiber), so the second effect setup would still scroll (and the bug was observed under StrictMode double-mount). The implemented guard compares against the PREVIOUS value (`prevShownLevel` ref initialized to the mount-time `shownLevel`), which is robust under double-mount either way: `shownLevel` cannot change between the two setups, so the mount run is always a no-change, while a user level-button click always is a change.

### Files changed
- `src/components/rules/player-classes/PlayerClassLevels.jsx` — effect now fires only when `shownLevel` changed since the previous effect run (user-initiated level change) AND is `> 0` (toggle-off stays silent). Mount-time and collapse/re-expand-remount runs are no-ops; the lane/header deep-link scroll is unopposed.
- `src/components/rules/player-classes/PlayerClassLevels.test.jsx` (new) — unit regression lock, StrictMode-wrapped (mirrors `main.jsx` double-mount; catches a boolean-ref guard regression): no scroll on mount at `shownLevel=1`; scrolls `level-3` on user change; silent on toggle-off (`0`); silent on remount at the same level. `LevelSelector` is mocked (PlayerClass.test.jsx mocks every child; its dead bare-number effect would otherwise pollute the call surface).
- `src/components/rules/player-classes/PlayerClasses.deepLink.test.jsx` (new) — lane-level lock mirroring `Races.deepLink.test.jsx` (real child tree, mocked `scrollIntoView`): cold `?index=cleric` expands `.card.active#cleric`, never requests `level-1`, and the card scroll is the last request after the rAF-wrapped lane scroll flushes; click-to-expand still scrolls to the card; no `?index=` → no scrolls at all.

### How it was verified
- **Repro re-run (Playwright, dev server, instrumented `window.scrollTo` via `addInitScript`):**
  - 5e `?index=cleric`: was `rect.top -275.41` / `scrollY 565` with the last two scrollTo calls at `565.09` (`#level-1` docY 626.09 − 61) winning — now settles at **`rect.top 61.09` / `scrollY 229`**, all four recorded scrollTo calls targeting `228.59` (card top − 61), zero `level-1` calls.
  - 5e `?index=bard`: was `-338.41` / `575` — now **`61.09` / `175`**, single distinct scroll target.
  - 2024 `?index=cleric` control: **`60.99` / `251`** (unaffected before and after).
  - Spells `?index=fire-bolt` control: `61.13` (app-wide 61px convention intact).
- **Adjacent behavior (SCOPE BOUND re-check):** click-to-expand on `/rules/classes` still expands, writes `?index=cleric`, lands at `61.09` with a single scroll target; **click-to-level-row UX preserved** — clicking level 5 on the expanded card activates the button and scrolls `#level-5` to a stable `61.09` (recorded target `565.09` = level-5 docY − 61), i.e. the user-initiated scroll still fires.
- **Tests:** `PlayerClassLevels.test.jsx` + `PlayerClasses.deepLink.test.jsx` — 7/7 pass; negative-verified (fix temporarily reverted → 5/7 fail, including both files' `level-1` locks). Touched folder `src/components/rules/player-classes/` — 25 files / 161 tests pass. `npm run lint` — zero errors, zero warnings.
- **Hygiene:** console clean (0 errors/warnings on the verification navigations); localStorage restored key-for-key to the pre-probe snapshot (7 keys, zero diffs — the classes lane writes no storage); `git status --porcelain public/data/` clean.