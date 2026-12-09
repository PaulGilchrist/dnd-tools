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

## Resolution

**Outcome: FIXED (app-side graceful degradation).** Resolved 2026-12-09.

### What was actually wrong

Both halves of the original diagnosis were confirmed:

1. **Asset gap (verified against the filesystem, not just the JSON):** exactly 7 of the 636 `index` values in `public/data/monsters.json` lack `public/images/<index>.jpg` — `fey-spirit-trickster`, `fey-spirit-warrior`, `fey-spirit-guide`, `otherworldly-steed`, `kuo-oa-monitor`, `rhinoceros`, `yuan-ti-malison`. `public/images/` is repo-owned (not synced by `scripts/sync-data.mjs`), so this is NOT an upstream data problem — the JSON is fine; the seven art files were never added to this repo.
2. **Missing resilience:** `src/components/common/MonsterStats.jsx` rendered `<img src={getMonsterImageUrl(index)}>` unconditionally with no `onError`. Live repro confirmed: expanded card, `img.monster-thumbnail` with `complete: true, naturalWidth: 0`; clicking it opened `.cover-overlay` around the same dead URL with no artist credit.

One correction to the original report: in the **dev** server the missing image does not return 404 — Vite's SPA fallback serves `index.html` with HTTP 200 for `/dnd-tools/images/<index>.jpg`, so the browser fails to *decode* HTML as an image (`naturalWidth: 0`, `complete: true`). In production (GitHub Pages) it is a genuine 404. The DOM symptom is identical either way.

### Why the fix is app-side (no new art files)

The Expected behavior explicitly allows graceful degradation ("hide the image box / show a placeholder"). Fabricating or downloading the seven copyrighted artwork files is out of scope for this session; the art itself remains an open action item below.

### Changes

- `src/components/common/MonsterStats.jsx` — added an `imageFailed` state; the thumbnail carries `onError={() => setImageFailed(true)}` and the entire `.monster-image` box (thumbnail + artist credit) is conditionally removed from the DOM on failure. This replaces the suggested `parentElement.style.display = 'none'` with conditional rendering — no inline styles, no new CSS. Because the thumbnail is gone, `handleImageClick` is unreachable, so the dead-image `cover-overlay` can no longer open either. The common component serves BOTH rule versions (5e re-exports it via `src/components/monsters/MonsterStats.jsx`; 2024 wraps the common `MonsterCard`), so the single change covers the version-agnostic monster lane — no sibling fix needed. Cards are keyed by `monster.index` upstream (`Monster2024List.jsx`, `MonsterLore.jsx`), so the state resets per monster (no cross-monster bleed).
- `src/components/common/MonsterStats.imageFallback.test.jsx` (new) — 6 regression tests mirroring the `.crDecimals.test.jsx` suffix convention: index-derived URL, image box hidden on `error` event, artist credit hidden with a failed image (rhinoceros case), no clickable thumbnail remains after failure, stat block keeps rendering, healthy path (aarakocra) unchanged incl. click → `handleImageClick`.

### Verification

- **Pre-fix live repro:** `?index=fey-spirit-trickster` → card expanded, thumbnail `naturalWidth: 0`; overlay opened on the dead URL, no credit. Contrast `?index=aarakocra` → `naturalWidth: 1024`.
- **Post-fix live re-verification (Playwright):** `?index=fey-spirit-trickster` → card still expands via deep link; no `.monster-image`/thumbnail/credit in the DOM; Armor Class/Hit Points/Speed all render; console 0 errors / 0 warnings. `?index=rhinoceros` (missing file, carries artist "Polar Engine") → box + credit hidden, stats intact. Sanity: `?index=aarakocra` → thumbnail renders (`naturalWidth: 1024`), click opens overlay with the real image (`naturalWidth: 1024`), overlay closes.
- `npx vitest run src/components/common/MonsterStats.imageFallback.test.jsx` → 6/6 pass.
- `npx vitest run src/components/common/` → 28 files / 519 tests pass (no unrelated failures).
- `npm run lint` → clean (0 errors, 0 warnings).
- `git status --porcelain public/data/` → empty. localStorage snapshot before/after verification identical (no keys created or changed).

### Open action item (art — outside this repo's code fix)

The seven monsters still have no artwork. To fully satisfy "every monster has a thumbnail asset", add these JPGs to `public/images/` (sourced from the campaign-suite art pipeline or otherwise licensed; do not fabricate): `fey-spirit-trickster.jpg`, `fey-spirit-warrior.jpg`, `fey-spirit-guide.jpg`, `otherworldly-steed.jpg`, `kuo-oa-monitor.jpg`, `rhinoceros.jpg`, `yuan-ti-malison.jpg`. Until then those seven cards hide the image box gracefully instead of showing a broken icon.