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