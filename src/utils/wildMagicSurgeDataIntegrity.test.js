// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/utils/ → repo root (same DATA_ROOT pattern as classesDataIntegrity.test.js —
// recount the `..` depth when copying; wrong depth fails loudly via ENOENT)
const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');

const rows = JSON.parse(readFileSync(resolve(DATA_ROOT, 'wild-magic-surge.json'), 'utf8'));

// Durations the d20 wild-magic-surge table actually uses. A strict allow-list
// catches the whole defect class of malformed durations — including the shipped
// `"1 hours"` typo on row 77-80 (bug-upstream-wild-magic-surge-duration-typo)
// and any future variant ("1 day", "3 minutes", …) — which a blacklist regex
// like /^\d+ hours$/ never could.
const ALLOWED_DURATIONS = new Set([
    '1 minute',
    '1 hour',
    '1d4 hours',
    'start of your next turn',
    'end of your next turn',
    'end of your current turn',
]);

describe('wild-magic-surge data integrity', () => {
    it('census and range integrity: 25 rows partitioning 01-100, no duplicates or gaps', () => {
        // Non-vacuity guard — a wrong DATA_ROOT path or emptied read must
        // fail loudly instead of letting the scan below pass empty.
        expect(rows.length).toBe(25);

        const pad = (n) => String(n).padStart(2, '0');
        // The range column is the table's row key (each d100 outcome maps to
        // exactly one surge): ranges must block-partition 01-100 in steps of 4.
        const expectedRanges = Array.from({ length: 25 }, (_, i) => `${pad(i * 4 + 1)}-${pad(i * 4 + 4)}`);
        expect(rows.map((row) => row.range)).toEqual(expectedRanges);

        rows.forEach((row) => {
            expect(typeof row.range, `row ${row?.range}`).toBe('string');
            expect(row.range.trim(), `range on row ${row?.range}`).not.toBe('');
            expect(typeof row.duration, `row ${row?.range}`).toBe('string');
            expect(row.duration.trim(), `duration on row ${row?.range}`).not.toBe('');
            expect(typeof row.effect, `row ${row?.range}`).toBe('string');
            expect(row.effect.trim(), `effect on row ${row?.range}`).not.toBe('');
        });
    });

    it('every duration is in the controlled vocabulary, and dice durations agree with the effect text', () => {
        const offenders = rows
            .filter((entry) => !ALLOWED_DURATIONS.has(entry.duration))
            .map((entry) => `${entry.range}: ${JSON.stringify(entry.duration)}`);
        expect(
            offenders,
            `unvocabulary durations (regression lock: row 77-80 shipped "1 hours", ` +
                'ungrammatical and contradicted by its effect "...poisoned for 1d4 hours")'
        ).toEqual([]);

        // The 77-80 regression essence: duration and effect must agree.
        const row = rows.find((entry) => entry.range === '77-80');
        expect(row, 'no row with range 77-80').toBeDefined();
        expect(row.effect).toContain(row.duration);
    });
});