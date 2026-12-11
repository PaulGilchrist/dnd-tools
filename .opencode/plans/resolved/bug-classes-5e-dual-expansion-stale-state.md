# Bug: 5e classes lane allows dual card expansion — switching class cards leaves the previous card expanded, diverging from the URL

### Summary
On `/rules/classes` under the 5e rule version, expanding one class card and then clicking a different class card's header expands the second while the FIRST stays expanded (`.active` + mounted body) — the URL says `?index=<new>` (single expansion) while the page shows two. Toggling the stale card off then wipes the URL entirely while the current card stays expanded — the divergence runs in both directions. The 2024 roster and every sibling card lane (spells, magic items, monsters, races, conditions) keep single-expansion under the identical click sequence.

### Steps to reproduce
Flow A (pure UI, no deep link):

1. Dev server running, rule version **5e** (nav button active), fresh or clean localStorage.
2. Open `http://localhost:5173/dnd-tools/rules/classes`.
3. Click the **Wizard** card header → it expands, URL becomes `?index=wizard`, exactly one `.card.active`.
4. Scroll to top, click the **Bard** card header → URL becomes `?index=bard`.

Flow B (deep-link variant, same outcome):

1. Open `http://localhost:5173/dnd-tools/rules/classes?index=wizard` (or with an inner param, e.g. `?index=wizard&subclass=evocation`).
2. Click the **Bard** card header.

Flow C (the second divergence direction):

1. Continue from Flow A step 4 (both cards expanded, URL `?index=bard`).
2. Click the **Wizard** card header (the stale expanded card) to toggle it off.

### Expected behavior
The lane's URL is the single-expansion source of truth (`?index=` carries ONE class; `expandCard` writes `setSearchParams({ index })` / `setSearchParams({})`). Expanding a second card should collapse the first — exactly one `.card.active` at any time, matching the address bar. This is the repo-wide expanded-card convention and the behavior of every sibling lane.

### Actual behavior
- **Flow A/B step 4**: `document.querySelectorAll('.player-class-page .card.active')` returns **`["bard", "wizard"]`** — both cards carry `.active`, both `.card-body`s are mounted, and the page shows 10 `.playerClass-btn-subclass` buttons (8 wizard + 2 bard) simultaneously while `location.search === "?index=bard"`. Console stays clean (no errors/warnings).
- **Flow C step 2**: URL is cleared to `""` (the stale card's `onExpand(false)` → `setSearchParams({})` wipes the CURRENT card's index too), yet the bard body REMAINS mounted (`activeCards: ["bard"]`, `bardBody: true`) — the page shows one expansion while the URL asserts zero. A reload at that URL would show none.
- **Controls (same sequences, all clean)**:
  - 2024 roster, Flow A: step 4 → `activeCards: ["bard"]`, `wizardBody: false` (PlayerClass2024 is fully controlled: `const isExpanded = !!expand`).
  - Magic items (`/magic-items`, click `adamantine_armor` then `adamantine_weapon`): only `adamantine_weapon` active, URL `?index=adamantine_weapon`.
  - Spells (`/spells`, click `acid-arrow` then `acid-splash`): only `acid-splash` active, URL `?index=acid-splash`.
- **Pre-existing, not introduced by the run-30 commits**: the internal-state pattern predates `ea3d0b6`/`2fccf73` (`git log -- src/components/rules/player-classes/PlayerClass.jsx` → `ea3d0b6` only plumbed `shownSubclass`; the `useState`-from-prop pattern dates to `82dcee5`/`0bc7f0c`). Run-28/29 class-lane descents never expanded two cards in sequence, so this path was unprobed.

### Likely location
Confident (read the source; diagnosis matches the live DOM exactly):

- `src/hooks/usePlayerClassLogic.js` — `isExpanded` is `useState(() => !!initialShownLevel)`, initialized from the `expand`-derived prop **once at mount** and never re-synced when the prop changes. `PlayerClass.jsx` passes `expand={shownCard === playerClass.index}`, so when the lane's `shownCard` moves to another class the old card keeps `isExpanded === true`.
- `src/components/rules/player-classes/PlayerClass.jsx` — `handleToggle` forwards `onExpand(!isExpanded)`; nothing reconciles prop → state.
- The sibling components all solve this: `SpellCard.jsx` / `MagicItemCard.jsx` carry a prop-sync effect (`useEffect(() => { if (expand !== isExpanded) setIsExpanded(expand); }, [expand, isExpanded])`), `MonsterCard.jsx` has the equivalent via `expandRef`, and `PlayerClass2024.jsx` / `RaceItem.jsx` / `ConditionItem.jsx` are fully controlled (`isExpanded = expand`). The 5e `PlayerClass` is the sole card component with internal expansion state and no sync.

### Suggested fix
Add the sibling-consistent prop-sync to the 5e card. Minimal option (SpellCard/MagicItemCard pattern): in `PlayerClass.jsx` (or inside `usePlayerClassLogic`, which is 5e-only — `PlayerClass2024` does not use it), add

```js
useEffect(() => {
    if (expand !== isExpanded) {
        setIsExpanded(expand);
    }
}, [expand, isExpanded]);
```

and export `isExpanded`/`setIsExpanded` accordingly from the hook. Alternative (cleaner long-term): make `PlayerClass` fully controlled like `PlayerClass2024` (`isExpanded = expand`) — but that changes the `usePlayerClassLogic` API (it also seeds `shownLevel` from `initialShownLevel`), so the sync-effect option is the lower-blast-radius fix. Lock both flows in a co-located test: expand A → click B → exactly one active card + `?index=bard`; toggle stale A off → URL clear AND no body mounted. Also worth a regression check that the cold deep link (`?index=wizard`) still mounts expanded (the initializer path the sync effect must not fight on first render — the sibling components' effect is a proven pattern for exactly this).

### Severity
Minor UX issue — state-divergence between the URL contract and the rendered page on the lane's primary browsing interaction (card-to-card switching); no data integrity impact, fully recoverable by reload, and confined to the 5e roster. Same class as `resolved/bug-monster-lore-subtype-url-sync.md` (URL-contract consistency), but on a mainline flow rather than an edge path.

## Resolution

**FIXED — diagnosis confirmed as filed.** Reproduced live first (isolated `qa-bugfix` partition, fresh 5e): Flow A step 4 → `activeCards: ["bard","wizard"]`, both bodies mounted, 10 `.playerClass-btn-subclass` buttons with `?index=bard`; Flow C → URL cleared to `""` while `activeCards: ["bard"]` persisted. Root cause verified exactly as the bug file stated: `usePlayerClassLogic.js` seeded `isExpanded` from `initialShownLevel` once at mount and `PlayerClass.jsx` had no prop→state sync, while `SpellCard`/`MagicItemCard` carry the sync effect and `PlayerClass2024`/`RaceItem`/`ConditionItem` are fully controlled.

**Files changed:**
- `src/hooks/usePlayerClassLogic.js` — exported `setIsExpanded` (the hook's raw useState setter) so the component can sync to the prop.
- `src/components/rules/player-classes/PlayerClass.jsx` — added the SpellCard/MagicItemCard-pattern sync effect: `useEffect(() => { if (expand !== isExpanded) setIsExpanded(expand); }, [expand, isExpanded, setIsExpanded])`. Note: unlike the sibling files' copies, this one carries NO `react-hooks/set-state-in-effect` disable (the setter arrives through a custom hook, so the rule doesn't fire — an unused-directive warning did) and DOES list `setIsExpanded` in deps (exhaustive-deps can't prove a hook-returned setter stable; it is the raw useState setter, so no re-fire loop). The cold deep-link initializer is untouched — on first render prop and state agree, so the effect is a no-op there.
- `src/components/rules/player-classes/PlayerClass.test.jsx` — added `setIsExpanded: vi.fn()` to both hook-mock return branches (mock/API parity with the new export).
- `src/components/rules/player-classes/PlayerClasses.expandSync.test.jsx` (NEW) — regression lock, real child tree + mocked data/hooks/scroll (`PlayerClasses.urlSync.test.jsx` convention): Flow A (expand Wizard → click Bard → exactly one `.card.active` = `bard`, `?index=bard`, Wizard body unmounted), Flow C (toggle current card off → URL cleared + zero mounted bodies), Flow B (cold deep link switches cleanly), and the initializer guard (cold `?index=bard` still mounts expanded). All four assertions fail pre-fix (3 of them) and pass post-fix.

**Dual-ruleset check:** `PlayerClass2024.jsx` is fully controlled (`isExpanded = !!expand`) — no 2024 change needed; 2024 Flow A re-probed post-fix as a control (clean single-expansion). `usePlayerClassLogic` has no other consumers (grep-verified).

**Verification:**
- Tests: `npx vitest run src/components/rules/player-classes/ src/hooks/usePlayerClassLogic.test.js` → 29 files / 225 tests passed (the new test file confirmed FAILING pre-fix first). `npm run lint` → zero errors, zero warnings.
- Live re-verification (isolated `qa-bugfix` tab, clean navigations, settled-state reads): Flow A → `activeCards: ["bard"]`, `wizardBody: false`, 2 subclass buttons, `?index=bard`; Flow C → `""`, zero active cards, zero mounted bodies; Flow B cold `?index=wizard` → mounts expanded, click Bard → exactly one active; adjacent run-30 surface intact (cold `?index=wizard&subclass=evocation` → Evocation button active, 8 subclass buttons, one active card); zero console errors on the lane after a clean load.
- Pitfall hit during verification: two consecutive edits to `PlayerClass.jsx` (2-dep effect, then 3-dep) hot-swapped through Vite HMR into the already-open repro tab and produced a burst of React "useEffect final argument changed size between renders" errors plus one stale intermediate read — an HMR fast-refresh artifact, NOT the shipped code's behavior. Re-verifying after a clean `page.goto` showed zero console errors and the correct settled state. When live-verifying an edit sequence, prefer a fresh navigation over reading an HMR-mutated tab.
- Cleanup: isolated partition keys were `theme` (mount write) + `ruleVersion` (control probe); tab closed = exact partition discard, persistent profile untouched. `git status --porcelain public/data/` empty.