# bug-fey-spirit-image-filename-mismatch

### Summary
Two of the seven monster art files added in `3c7ee32` were committed with names that do not match their monster indices: `fey-spirit-trickster-warrior.jpg` / `fey-spirit-trickster-guide.jpg` exist, but the convention-derived URLs for monsters `fey-spirit-warrior` / `fey-spirit-guide` point at `fey-spirit-warrior.jpg` / `fey-spirit-guide.jpg`, which do not exist — so those two monsters never render art (the onError guard hides the image box). The "7 missing art files ADDED" claim in the playbook/data-quirks is true for only 5 of 7.

### Steps to reproduce
1. With the dev server running, open `http://localhost:5173/dnd-tools/monsters/search?index=fey-spirit-warrior` (cold deep link expands the card).
2. Observe the expanded stat block: no `.monster-image` box and no `<img>` element at all (the `MonsterStats` onError guard removed it).
3. Control: open `http://localhost:5173/dnd-tools/monsters/search?index=fey-spirit-trickster` — the image box renders with `src="/dnd-tools/images/fey-spirit-trickster.jpg"`, `naturalWidth 1254`.
4. Offline check: `node -e` over `public/data/monsters.json` deriving `public/images/<index>.jpg` for all 636 monsters reports exactly 2 missing: `fey-spirit-warrior`, `fey-spirit-guide`; `ls public/images | grep fey` shows the near-miss files `fey-spirit-trickster-warrior.jpg` (2.4MB) and `fey-spirit-trickster-guide.jpg` (2.5MB).

### Expected behavior
Every monster with a repo-owned art file renders its image. The files added in `3c7ee32` were intended to cover `fey-spirit-warrior` and `fey-spirit-guide` (they are visually the warrior/guide fey spirits), so those two monsters should show art like the other 634.

### Actual behavior
`fey-spirit-warrior` and `fey-spirit-guide` render no image: in dev, Vite's SPA fallback returns index.html for the missing `.jpg` (naturalWidth 0), the `onError` handler in `MonsterStats` hides the `.monster-image` box, and no art is ever shown. Graceful degradation works (no broken-image icon), but the art addition silently missed these two.

### Likely location
Repo-side asset naming, NOT upstream data: `public/data/monsters.json` indices (`fey-spirit-warrior`, `fey-spirit-guide`) are correct and authoritative; `public/images/` is repo-owned (explicitly NOT synced by `scripts/sync-data.mjs`). The mismatch was introduced in commit `3c7ee32` ("Add monster images"), which named two files `fey-spirit-trickster-{warrior,guide}.jpg` while the URL convention in `src/utils/monsterUtils.js:11` (`getMonsterImageUrl = index => images/<index>.jpg`) requires `fey-spirit-{warrior,guide}.jpg`. Confident.

### Suggested fix
Rename the two files (no code change):

```
git mv public/images/fey-spirit-trickster-warrior.jpg public/images/fey-spirit-warrior.jpg
git mv public/images/fey-spirit-trickster-guide.jpg public/images/fey-spirit-guide.jpg
```

Then re-verify with the offline sweep (derive `<index>.jpg` for all 636 monsters — expect 0 missing) and a live expand of `?index=fey-spirit-warrior` (expect `naturalWidth > 0`). Note the playbook's data-quirks bullet about the "7 added" files should be corrected once the rename lands.

### Severity
Minor UX issue — two of 636 monsters lack display art; the onError guard degrades gracefully (no broken icons, no console-visible failure beyond the network layer). Not a data-integrity risk: the data itself is correct; only repo-owned asset filenames diverge from the naming convention.

## Resolution

**FIXED — 2026-12-11.** Diagnosis confirmed exactly as filed: repo-side asset naming, NOT upstream (`public/data/monsters.json` indices `fey-spirit-warrior`/`fey-spirit-guide` are correct and authoritative; `getMonsterImageUrl` at `src/utils/monsterUtils.js:11` derives `images/<index>.jpg`; commit `3c7ee32` added 7 art files, 5 matched indices, the 2 off-convention `fey-spirit-trickster-{warrior,guide}.jpg` matched nothing). Live repro first confirmed the pre-fix behavior: both monsters expanded via `?index=` deep link with NO `.monster-image` box and NO `<img>` at all (the `MonsterStats` onError guard removed it), while the `fey-spirit-trickster` control rendered `naturalWidth 1254`.

### Files changed (pure asset rename via plain `mv`; no code change — staging left to the primary)
- `public/images/fey-spirit-trickster-warrior.jpg` → `public/images/fey-spirit-warrior.jpg`
- `public/images/fey-spirit-trickster-guide.jpg` → `public/images/fey-spirit-guide.jpg`

New regression lock:
- `src/utils/monsterImages.test.js` (NEW) — offline sweep co-located in `src/utils/` beside `monsterUtils.js`, following the `fieldCoverage.test.js` DATA_ROOT pattern (2×`..` from `src/utils/`) and the MagicItemCard smoke-test loud-fail convention. Expected filenames are derived from `getMonsterImageUrl` itself (a convention change moves the sweep with it). Asserts: (a) `monsters.json` parses non-empty with >600 entries — a wrong `..` depth or empty data fails loudly, not as "0 monsters, all good"; (b) EVERY monster index has art at its convention URL (0 missing); (c) explicit fey-spirit class lock — all four fey-spirit indices (`fey-spirit`, `fey-spirit-trickster`, `fey-spirit-warrior`, `fey-spirit-guide`) have convention-shaped URLs and existing files. NEGATIVE-VERIFIED: temporarily restoring the pre-fix name failed exactly the two sweep tests (`expected [ 'fey-spirit-warrior' ] to deeply equal []`), then the rename was restored.

### Verification
- **Repro steps re-run (Playwright, fresh isolated-context tabs = fresh HTTP cache)**: `?index=fey-spirit-warrior` and `?index=fey-spirit-guide` cold deep-link expand (`.card.active`) and render `.monster-image` with `src=/dnd-tools/images/<index>.jpg`, `complete=true`, `naturalWidth=1254` (pre-fix: no box, no img). Controls: `?index=fey-spirit-trickster` unchanged (`naturalWidth 1254`); unrelated `?index=rhinoceros` unchanged (`naturalWidth 1254`).
- **Offline sweep**: all 636 monster indices → 0 missing art files (exactly 2 pre-fix).
- **Tests/lint**: `npx vitest run src/utils/monsterImages.test.js` → 3/3 pass; `npx vitest run src/utils/` → 18 files / 345 tests pass; `MonsterStats.imageFallback.test.jsx` → 6/6 pass (onError guard intact as defense-in-depth); `npm run lint` → zero errors, zero warnings.
- **Hygiene**: all browser probing ran in disposable isolated-context tabs; the only localStorage keys created were `theme` + `monsterFilter` (the lane's documented mount-time creation) — partitions disposed by tab close, persistent profile untouched; `git status --porcelain public/data/` empty.

### Notes for the primary (reported, not edited here)
- Playbook data-quirks bullet correction: the "only 5 of 7 actually match their monster indices … rename pending" claim is now stale — the rename landed; all 636/636 monsters have art. The `3c7ee32` history ("7 added") stays true as commit history.
- Stale comments left untouched (pure-rename scope; future test-maintenance pass): `src/components/common/MonsterStats.jsx:11-13` ("7 of the 636 monsters have no … art yet (e.g. fey-spirit-trickster, rhinoceros)" — now 0 missing and both examples load) and `src/components/common/MonsterStats.imageFallback.test.jsx:5-12` (same stale list as historical context; the guard itself remains valuable).
- Out-of-scope observation: `public/images/` holds unused files matching no index — typo duplicates (`rhinocerous.jpg` vs the real `rhinoceros.jpg`, `kuo-toa-monitor.jpg` vs `kuo-oa-monitor.jpg`, `bugbear-cheif.jpg`), orphan-looking art (`black-cat.jpg`, `bullywug-sage.jpg`, `crawling-claws.jpg`, `golden-dragon-wyrmling.jpg`, `human-berserker.jpg`, `lizard-queen.jpg`, `pack-mule.jpg`, `war-elephant.jpg`), location map files (legit — consumed via `locations.json` `image` fields), and `.DS_Store`. None cause missing art (the sweep covers all 636 indices); cleanup is the owner's call.