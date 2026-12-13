// @maintained-by-ai 2026-12-13
/**
 * Asset-integrity sweep: every monster index in public/data/monsters.json must have its art at the
 * URL getMonsterImageUrl derives (public/images/<index>.jpg). A missing file degrades SILENTLY —
 * MonsterStats' onError hides the whole image box, and in dev Vite's SPA fallback answers HTTP 200
 * (index.html) for the missing .jpg — so this sweep is the only loud signal.
 *
 * Regression class locked here: commit 3c7ee32 added seven art files but named two
 * fey-spirit-trickster-{warrior,guide}.jpg, which matched no monster index, so
 * fey-spirit-warrior / fey-spirit-guide rendered no art
 * (.opencode/plans/resolved/bug-fey-spirit-image-filename-mismatch.md).
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getMonsterImageUrl } from './monsterUtils';

// src/utils/ → repo root (same DATA_ROOT pattern as fieldCoverage.test.js — recount the `..`
// depth if this file ever moves; readFileSync below fails loudly on a wrong depth, and the
// roster-size assertion keeps the sweep from passing vacuously).
const PUBLIC_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');

// Derive the expected file from the SAME function the app uses, so a convention change moves
// this sweep with it instead of silently locking the old shape.
const artFileFor = (index) =>
    resolve(PUBLIC_ROOT, 'images', getMonsterImageUrl(index).split('images/')[1]);

const monsters = JSON.parse(readFileSync(resolve(PUBLIC_ROOT, 'data', 'monsters.json'), 'utf8'));

const missing = monsters
    .map((monster) => monster.index)
    .filter((index) => !existsSync(artFileFor(index)));

describe('monster art files match the getMonsterImageUrl convention', () => {
    it('has an art file for every monster index in the real roster', () => {
        expect(Array.isArray(monsters)).toBe(true);
        expect(monsters.length).toBeGreaterThan(600);
        expect(missing).toEqual([]);
    });

    it('names art images/<index>.jpg for every index (locks the 3c7ee32 fey-spirit regression class)', () => {
        // The sweep above derives every path from getMonsterImageUrl, so it moves with the
        // convention; this pins the convention shape itself. In 3c7ee32 the two mis-named
        // fey-spirit-trickster-{warrior,guide}.jpg files matched no index, so the URL scheme
        // silently stopped describing the art that existed. Assert per-index with the index in
        // the failure message so a future scheme change names the offenders.
        monsters.forEach((monster) => {
            expect(
                getMonsterImageUrl(monster.index),
                `expected images/${monster.index}.jpg for index "${monster.index}"`,
            ).toContain(`images/${monster.index}.jpg`);
        });
    });
});