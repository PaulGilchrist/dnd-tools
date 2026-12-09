# Bug: Monster search deep link expands the target card but never scrolls it into view (load race)

### Summary
Cold-loading `http://localhost:5173/dnd-tools/monsters/search?index=<monster>` expands the target stat block but leaves the page at the top — the target sits below the fold (observed at 1072px with an 883px viewport) and no scroll ever happens, because the scroll effect runs once on mount while the monster list is still loading and the element does not exist yet.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/monsters/search?index=adult-black-dragon` directly (fresh load, no prior navigation).
2. Wait 3–4 seconds (well past data load).
3. Observe: the Adult Black Dragon card IS expanded (Legendary/Lair Actions rendered — verified `innerText` contains "Legendary Actions"), but `window.scrollY === 0` and `document.getElementById('adult-black-dragon').getBoundingClientRect().top === 1072` (below the 883px viewport). The recipient of the link sees the top of an alphabetical monster list with no indication of where the target is.
4. Contrast: the equivalent spells deep link (`/dnd-tools/spells?index=wall-of-fire`) DOES scroll correctly (observed `scrollY 34187`, target at exactly the 61px navbar offset).

### Expected behavior
Deep-linked monsters scroll into view after the list renders, as spells/magic items do.

### Actual behavior
No scroll, ever, on cold load. (Warm in-page expansion via clicking a card does scroll — the effect re-runs when `shownCard` changes and the element exists.)

### Likely location
Confident: `src/components/monsters/MonsterSearch.jsx` lines 18–27 — the scroll effect is keyed on `[shownCard]` only and does `document.getElementById(shownCard)` inside a single `requestAnimationFrame`. On cold load `monstersLoading` is true, the component renders `<Loading />`, the element is null, and the effect never re-runs when `monstersData` arrives. Compare `src/data/utils.js` `scrollIntoView` (used by Spells/MagicItems/Lore) which retries via a 300ms `setTimeout` — still racy for slow loads but empirically works; the robust fix keys the effect on `[shownCard, monstersLoading]` (or `monstersData`).

### Suggested fix
```js
useEffect(() => {
    if (shownCard && !monstersLoading) {
        requestAnimationFrame(() => {
            const element = document.getElementById(shownCard);
            if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }
}, [shownCard, monstersLoading]);
```
Also consider unifying on the shared `scrollIntoView` util (61px navbar offset) — note this component uses `block: 'center'` while every other lane uses top-of-viewport + offset; the inconsistency is itself worth a UX decision.

### Severity
Broken feature (partial) — deep links are a shipped, headline feature ("shareable filters"/Plan 03 item 6); half of them (monsters) silently fail to show the shared target. Also affects the documented "deep link expands AND scrolls" behavior expectation.