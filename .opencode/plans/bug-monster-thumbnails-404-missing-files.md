# Bug: 7 of 636 monsters render broken thumbnail images (missing `public/images/<index>.jpg`, no fallback)

### Summary
Monster cards derive the thumbnail URL as `images/<index>.jpg` with no existence check or `onError` fallback. Seven monsters have no corresponding file in `public/images/`, so their expanded cards show a broken-image icon (observed `naturalWidth === 0`), and clicking the thumbnail opens the fullscreen overlay around the same dead image.

### Steps to reproduce
1. Open `http://localhost:5173/dnd-tools/monsters/search?index=fey-spirit-trickster` (or any of the seven below).
2. The card expands; observe the thumbnail area: `<img class="monster-thumbnail" src="/dnd-tools/images/fey-spirit-trickster.jpg">` with `complete: true, naturalWidth: 0` — a broken/empty image box inside the stat block.
3. Click the broken thumbnail: the `cover-overlay` modal opens showing the same dead image (no artist credit for this monster, so the overlay is just a broken icon).
4. Affected monsters (index → missing file), verified by cross-checking all 636 `index` values in `public/data/monsters.json` against `public/images/`:
   - Fey Spirit (Trickster) → `fey-spirit-trickster.jpg`
   - Fey Spirit (Warrior) → `fey-spirit-warrior.jpg`
   - Fey Spirit (Guide) → `fey-spirit-guide.jpg`
   - Otherworldly Steed → `otherworldly-steed.jpg`
   - Kuo-toa Monitor → `kuo-oa-monitor.jpg`
   - Rhinoceros → `rhinoceros.jpg`
   - Yuan-Ti Malison → `yuan-ti-malison.jpg`
5. Contrast: `?index=aarakocra` renders its thumbnail fine (`aarakocra.jpg` exists); all 7 location map images load (e.g. `waterdeep-map-player.jpg`, naturalWidth 6429).

### Expected behavior
Either every monster has a thumbnail asset, or cards degrade gracefully (hide the image box / show a placeholder) when the file is missing.

### Actual behavior
Broken-image UI on 7 cards (and in their overlays); network 404s for each missing file.

### Likely location
- Asset gap (confident): `public/images/` is repo-owned (647 files tracked in git, added by commits like "Add monster images"; `scripts/sync-data.mjs` does NOT sync images) — the seven files were simply never added when those monsters entered the synced data. **This is not an upstream dnd-campaign-suite data fix** — the JSON is fine; the repo is missing the art. (If the art exists upstream in campaign-suite's image pipeline, the fix is to copy those seven files in; otherwise source/generate them.)
- Missing resilience (confident): `src/components/common/MonsterStats.jsx` lines 53–67 render `<img src={getMonsterImageUrl(monster.index)}>` unconditionally; `src/utils/monsterUtils.js` `getMonsterImageUrl` is a pure string builder. No `onError` handler anywhere.

### Suggested fix
1. Add the seven missing JPGs to `public/images/` (find them in the campaign-suite art pipeline if it exists).
2. Add a defensive fallback in `MonsterStats.jsx`: `onError={(e) => e.currentTarget.parentElement.style.display = 'none'}` (or a placeholder component) so any future missing asset degrades instead of showing a broken icon. Note the project bans inline styles — use a CSS class toggle instead.

### Severity
Minor UX issue — cosmetic breakage on 1.1% of monster cards plus console/network 404 noise; no functional loss (all stat data renders).