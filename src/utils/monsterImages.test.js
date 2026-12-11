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
// depth if this file ever moves; the non-empty assertion below makes a wrong depth fail loudly).
const PUBLIC_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');

// Derive the expected file from the SAME function the app uses, so a convention change moves
// this sweep with it instead of silently locking the old shape.
const artFileFor = (index) =>
    resolve(PUBLIC_ROOT, 'images', getMonsterImageUrl(index).split('images/')[1]);

const monsters = JSON.parse(readFileSync(resolve(PUBLIC_ROOT, 'data', 'monsters.json'), 'utf8'));

describe('monster art files match the getMonsterImageUrl convention', () => {
    it('reads the real monsters.json (fails loudly on a wrong .. depth)', () => {
        expect(Array.isArray(monsters)).toBe(true);
        expect(monsters.length).toBeGreaterThan(600);
    });

    const missing = monsters
        .map((monster) => monster.index)
        .filter((index) => !existsSync(artFileFor(index)));

    it('has an art file for every monster index in the roster', () => {
        expect(missing).toEqual([]);
    });

    it('locks the fey-spirit regression class specifically', () => {
        // The two off-convention files from 3c7ee32: the convention URLs for
        // fey-spirit-warrior / fey-spirit-guide pointed at files that did not exist, so both
        // monsters silently rendered no art. The two trickster-named monsters already worked
        // and must keep working.
        const indices = ['fey-spirit', 'fey-spirit-trickster', 'fey-spirit-warrior', 'fey-spirit-guide'];
        indices.forEach((index) => {
            expect(getMonsterImageUrl(index)).toContain(`images/${index}.jpg`);
            expect(existsSync(artFileFor(index)), `no art file for ${index}`).toBe(true);
        });
    });
});