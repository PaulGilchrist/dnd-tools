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