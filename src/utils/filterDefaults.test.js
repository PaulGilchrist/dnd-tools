// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { isDefaultFilter } from './filterDefaults';

// Shared field-wise defaults comparison (2026-12-13 QA backlog — the in-form
// reset control's gate on all four filter lanes). Each lane passes its OWN
// defaults object (spellFilterDefaults.js / useMonsterFilter.js / lane
// components); this locks the comparison semantics itself. The spells
// delegation (isDefaultSpellFilter → isDefaultFilter, fresh-start hint) keeps
// the hint's check from diverging — filterFreshStartHint.test.js covers that
// consumer end-to-end.
const DEFAULTS = { name: '', level: 0, status: 'All' };

describe('isDefaultFilter', () => {
    it('is true for an object equal to the defaults on every key', () => {
        expect(isDefaultFilter({ name: '', level: 0, status: 'All' }, DEFAULTS)).toBe(true);
    });

    it('is true when extra keys ride along (stale-key tolerance — sanitizeFilter drops them at load)', () => {
        expect(isDefaultFilter({ ...DEFAULTS, environment: 'Underdark' }, DEFAULTS)).toBe(true);
    });

    it.each([
        ['a changed text field', { ...DEFAULTS, name: 'fire' }],
        ['a changed numeric field', { ...DEFAULTS, level: 3 }],
        ['a changed enum field', { ...DEFAULTS, status: 'Known' }],
    ])('is false for %s', (_label, filter) => {
        expect(isDefaultFilter(filter, DEFAULTS)).toBe(false);
    });

    // The cleared-numeric sentinel: '' is structurally non-default (0 !== '')
    // even though the monster predicate treats it as the default — the form
    // state genuinely differs from the defaults object, so the reset
    // affordance is owed. Locks the strict-comparison semantics.
    it('reads the cleared-numeric sentinel (\'\') as non-default on a numeric axis', () => {
        expect(isDefaultFilter({ ...DEFAULTS, level: '' }, DEFAULTS)).toBe(false);
    });

    it('reads a missing or explicitly-undefined value as non-default (undefined comparison)', () => {
        expect(isDefaultFilter({ name: '', level: 0 }, DEFAULTS)).toBe(false);
        expect(isDefaultFilter({ ...DEFAULTS, status: undefined }, DEFAULTS)).toBe(false);
    });

    it('is false for a null/undefined filter', () => {
        expect(isDefaultFilter(null, DEFAULTS)).toBe(false);
        expect(isDefaultFilter(undefined, DEFAULTS)).toBe(false);
    });
});