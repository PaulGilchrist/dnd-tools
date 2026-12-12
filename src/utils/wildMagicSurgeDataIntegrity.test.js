import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/utils/ → repo root (same DATA_ROOT pattern as classesDataIntegrity.test.js —
// recount the `..` depth when copying; wrong depth fails loudly via ENOENT)
const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');

const rows = JSON.parse(readFileSync(resolve(DATA_ROOT, 'wild-magic-surge.json'), 'utf8'));

describe('wild-magic-surge data integrity', () => {
    it('dataset census: 25 rows, each with range/duration/effect', () => {
        // Non-vacuity guard — a wrong DATA_ROOT path or emptied read must
        // fail loudly instead of letting the defect-class scan pass empty.
        expect(rows.length).toBe(25);
        rows.forEach((row) => {
            expect(typeof row.range).toBe('string');
            expect(typeof row.duration).toBe('string');
            expect(typeof row.effect).toBe('string');
        });
    });

    it('row 77-80 carries duration "1d4 hours" (regression: "1 hours" typo)', () => {
        // Regression lock for bug-upstream-wild-magic-surge-duration-typo:
        // the 77-80 row shipped `"duration": "1 hours"` — ungrammatical and
        // contradicted by its own effect text ("...poisoned for 1d4 hours").
        // Fixed upstream (dnd-campaign-suite) and synced; must stay "1d4 hours".
        const row = rows.find((entry) => entry.range === '77-80');
        expect(row, 'no row with range 77-80').toBeDefined();
        expect(row.duration).toBe('1d4 hours');
        expect(row.effect).toContain('1d4 hours');
    });

    it('no row duration matches the bare-integer-plural defect class', () => {
        // "1 hours" / "2 hours" ... are ungrammatical; the table's vocabulary
        // is "1 minute" / "1 hour" / turn-relative phrases / dice expressions.
        // The regex is anchored whole-value: "1d4 hours" does NOT match
        // (`\d+` cannot swallow "1d4"), so the fixed value stays green.
        const offenders = rows
            .filter((entry) => /^\d+ hours$/.test(entry.duration))
            .map((entry) => `${entry.range}: ${entry.duration}`);
        expect(offenders).toEqual([]);
    });
});