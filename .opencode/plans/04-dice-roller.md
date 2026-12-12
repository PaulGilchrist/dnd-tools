# 04 — Dice roller (always-visible 3D die tray)

A dndbeyond-style dice tray for the reference SPA: an always-visible bottom-left
bar offering all six die types (d4, d6, d8, d10, d12, d20) on every page, so a
player can roll the die a monster action or spell description names while
reading it. Clicking a die type throws a three.js die across the whole browser
window over whatever content is loaded; it tumbles, bounces, and settles
face-up with its engraved result, and stays until clicked again.

The six polyhedra were modeled in Blender with boolean-cut engraved numbers
(fit-to-face sizing, white inlay on saturated bodies) and ship as GLBs under
`public/models/dice/` alongside `dice-faces.json`, which stores each face's
normal and number-up vector so the settle quaternion can land the rolled
number upright to the camera. A d10 face engraved `0` reads as 10.

## Items

- [x] Model d4/d6/d8/d10/d12/d20 in Blender; engrave numbers; export
      `public/models/dice/*.glb` + `public/models/dice/dice-faces.json`.
- [x] `src/components/dice-roller/` — `DiceRoller.jsx` (always-visible tray),
      `DiceStage.jsx` (full-window overlay + projected dismiss hit-box),
      `diceScene.js` (three.js throw/tumble/settle animation), `diceUtils.js`
      (pure roll + orientation math) with unit tests beside each.
- [x] Mount beside `BackToTop` in `src/App.jsx`; theme-token CSS; `no-print`;
      `prefers-reduced-motion` fallback; page content stays clickable under
      the overlay (canvas is `pointer-events: none`).

Status: shipped 2026-12-12; **explored e2e 2026-12-12 (run 40)** — no longer a top
Priority Target. Coverage row is now `deep` in `docs/app-exploration.md`. Two bugs
filed from the descent: `bug-dice-roller-load-error-no-dismiss` (asset-load failure
renders a centered error with no dismiss affordance — Escape no-op, `.dice-hit` left
0×0) and `bug-dice-stage-below-rules-general-content-zindex` (on `/rules/general` the
die is invisible + unclickable — `.dice-stage` z-index 999 < `.rules-search-wrapper`
1000). Key source paths: src/components/dice-roller/,
public/models/dice/, src/App.jsx (DiceRoller mount).