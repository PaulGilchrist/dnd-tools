import { describe, it, expect } from 'vitest';
import { shouldRender, resolveValue, resolveColumns, rowKeyFor } from './fieldRenderers';
import { asDie } from './fieldFormatters';

describe('shouldRender', () => {
    const config = { field: 'value', label: 'Value' };

    it('is false without a config or field', () => {
        expect(shouldRender({ value: 1 }, null)).toBe(false);
        expect(shouldRender({ value: 1 }, {})).toBe(false);
    });

    it('is false for undefined, null and blank strings', () => {
        expect(shouldRender({}, config)).toBe(false);
        expect(shouldRender({ value: null }, config)).toBe(false);
        expect(shouldRender({ value: '' }, config)).toBe(false);
        expect(shouldRender({ value: '   ' }, config)).toBe(false);
    });

    it('hides zero by default but shows it when showZero is set', () => {
        expect(shouldRender({ value: 0 }, config)).toBe(false);
        expect(shouldRender({ value: 0 }, { ...config, showZero: true })).toBe(true);
    });

    it('hides empty arrays and empty objects', () => {
        expect(shouldRender({ value: [] }, config)).toBe(false);
        expect(shouldRender({ value: {} }, config)).toBe(false);
    });

    it('shows false and populated collections', () => {
        expect(shouldRender({ value: false }, config)).toBe(true);
        expect(shouldRender({ value: [1] }, config)).toBe(true);
    });

    it('honours a condition predicate', () => {
        const conditional = { ...config, condition: (source) => source.allow === true };
        expect(shouldRender({ value: 1, allow: false }, conditional)).toBe(false);
        expect(shouldRender({ value: 1, allow: true }, conditional)).toBe(true);
    });

    it('tolerates a null source', () => {
        expect(shouldRender(null, config)).toBe(false);
    });
});

describe('resolveValue', () => {
    it('returns the raw value when no formatter is given', () => {
        expect(resolveValue({ n: 5 }, { field: 'n' })).toBe(5);
    });

    it('applies a formatter', () => {
        expect(resolveValue({ n: 6 }, { field: 'n', format: asDie })).toBe('d6');
    });

    it('joins arrays', () => {
        expect(resolveValue({ list: ['a', 'b'] }, { field: 'list' })).toBe('a, b');
    });
});

describe('resolveColumns', () => {
    it('uses declared columns when given', () => {
        const declared = [{ key: 'a', header: 'A' }];
        expect(resolveColumns([{ a: 1, b: 2 }], declared)).toEqual(declared);
    });

    it('derives columns from the union of row keys, in order, without duplicates', () => {
        expect(resolveColumns([{ a: 1 }, { b: 2, a: 3 }])).toEqual([
            { key: 'a', header: 'a' },
            { key: 'b', header: 'b' },
        ]);
    });

    it('ignores non-object rows', () => {
        expect(resolveColumns([null, 'x', { a: 1 }])).toEqual([{ key: 'a', header: 'a' }]);
    });
});

describe('rowKeyFor', () => {
    const columns = [{ key: 'roll_range' }, { key: 'effect' }];

    it('prefers the designated row key', () => {
        expect(rowKeyFor({ roll_range: '01-10', effect: 'x' }, 'roll_range', columns)).toBe('01-10');
    });

    it('falls back to a join of every column', () => {
        expect(rowKeyFor({ effect: 'x' }, 'roll_range', columns)).toBe('x');
    });

    it('falls back to the serialised row', () => {
        expect(rowKeyFor({ z: 1 }, 'roll_range', columns)).toBe(JSON.stringify({ z: 1 }));
    });

    it('handles a missing row', () => {
        expect(rowKeyFor(null, 'roll_range', columns)).toBe('empty-row');
    });
});
