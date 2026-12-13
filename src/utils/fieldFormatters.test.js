// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import {
    asDie, asDicePair, asFeet, asPlus, asUses, asLabel, asRange, asList, hasValue,
} from './fieldFormatters';

// Documented contract: every formatter is total — never throws, returns '' for absent input.
describe.each([
    ['asDie', asDie],
    ['asDicePair', asDicePair],
    ['asFeet', asFeet],
    ['asPlus', asPlus],
    ['asUses', asUses],
    ['asLabel', asLabel],
    ['asRange', asRange],
    ['asList', asList],
])('%s is total over absent input', (_name, format) => {
    it.each([[undefined], [null], ['']])('returns "" for %j input', (input) => {
        expect(format(input)).toBe('');
    });
});

describe('asUses', () => {
    it('returns "" for null, undefined and empty-string counts', () => {
        expect(asUses(undefined, 'use')).toBe('');
        expect(asUses(null, 'use')).toBe('');
        expect(asUses('', 'use')).toBe('');
    });
});

describe('asDie', () => {
    it('prefixes bare numbers and preserves an existing d/D prefix', () => {
        expect(asDie(6)).toBe('d6');
        expect(asDie('d6')).toBe('d6');
        expect(asDie('D20')).toBe('D20');
    });
});

describe('asDicePair', () => {
    it('renders both data shapes and tolerates a missing count', () => {
        expect(asDicePair({ dice_count: 2, dice_value: 6 })).toBe('2d6');
        expect(asDicePair({ energy_die_num: 4, energy_die_type: 6 }, 'energy_die_num', 'energy_die_type')).toBe('4d6');
        // Bare "d6" is valid D&D shorthand for 1d6 — intentional rendering; pin kept per the
        // tidy-up 15/22 per-shape adjudication (data census: no one-sided shapes on disk).
        expect(asDicePair({ dice_value: 6 })).toBe('d6');
        expect(asDicePair({})).toBe('');
    });

    it('renders "" for a count with no die size rather than malformed "2d"', () => {
        // tidy-up item 15/22 (.opencode/plans/test-maintain-bugs.md, run1#218): a trailing
        // "d" with no die size is not valid dice notation; totality contract -> ''.
        expect(asDicePair({ dice_count: 2 })).toBe('');
        expect(asDicePair({ energy_die_num: 4 }, 'energy_die_num', 'energy_die_type')).toBe('');
    });
});

describe('asFeet', () => {
    it('appends the unit unless one is already present, and accepts a custom unit', () => {
        expect(asFeet(10)).toBe('10 ft.');
        expect(asFeet('10 ft.')).toBe('10 ft.');
        expect(asFeet('5 feet')).toBe('5 feet');
        expect(asFeet(10, 'm.')).toBe('10 m.');
    });
});

describe('asPlus', () => {
    it('prefixes positive numbers and passes prose strings through untouched', () => {
        expect(asPlus(2)).toBe('+2');
        expect(asPlus(0)).toBe('0');
        expect(asPlus(-3)).toBe('-3');
        expect(asPlus('Dexterity modifier (when not wearing armor)')).toBe('Dexterity modifier (when not wearing armor)');
    });
});

describe('asUses', () => {
    it('singularises at 1 and pluralises otherwise, honouring irregular plurals', () => {
        expect(asUses(1, 'use')).toBe('1 use');
        expect(asUses(2, 'use')).toBe('2 uses');
        expect(asUses(0, 'use')).toBe('0 uses');
        expect(asUses(1, 'slot', 'slots')).toBe('1 slot');
        expect(asUses(3, 'slot', 'slots')).toBe('3 slots');
    });
});

describe('asLabel', () => {
    it('turns machine tokens into prose and blanks whitespace-only input', () => {
        expect(asLabel('skill_check')).toBe('Skill check');
        expect(asLabel('recharge on roll')).toBe('Recharge on roll');
        expect(asLabel('long-rest')).toBe('Long rest');
        expect(asLabel('   ')).toBe('');
    });
});

describe('asRange', () => {
    it('renders two-sided, one-sided and bare-number ranges', () => {
        expect(asRange({ normal: 20, long: 60 })).toBe('20/60 ft.');
        expect(asRange({ normal: 5 })).toBe('5 ft.');
        expect(asRange({ long: 60 })).toBe('60 ft.');
        expect(asRange(5)).toBe('5 ft.');
        expect(asRange({})).toBe('');
    });
});

describe('asList', () => {
    it('joins arrays with commas and blanks non-array input', () => {
        expect(asList(['a', 'b', 'c'])).toBe('a, b, c');
        expect(asList([])).toBe('');
        expect(asList('nope')).toBe('');
    });
});

describe('hasValue', () => {
    it('treats 0, false and populated values as present', () => {
        expect(hasValue(0)).toBe(true);
        expect(hasValue(false)).toBe(true);
        expect(hasValue('x')).toBe(true);
        expect(hasValue([1])).toBe(true);
        expect(hasValue({ a: 1 })).toBe(true);
    });

    it('treats empty-ish input as absent', () => {
        expect(hasValue(null)).toBe(false);
        expect(hasValue(undefined)).toBe(false);
        expect(hasValue('')).toBe(false);
        expect(hasValue('   ')).toBe(false);
        expect(hasValue([])).toBe(false);
        expect(hasValue({})).toBe(false);
    });
});