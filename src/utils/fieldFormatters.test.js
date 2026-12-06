import { describe, it, expect } from 'vitest';
import {
    asDie, asDicePair, asFeet, asPlus, asUses, asLabel, asRange, asList, hasValue,
} from './fieldFormatters';

describe('asDie', () => {
    it('prefixes a bare number', () => {
        expect(asDie(6)).toBe('d6');
        expect(asDie(8)).toBe('d8');
    });

    it('leaves an already-prefixed string alone', () => {
        expect(asDie('d6')).toBe('d6');
        expect(asDie('D20')).toBe('D20');
    });

    it('returns empty string for absent input', () => {
        expect(asDie(undefined)).toBe('');
        expect(asDie(null)).toBe('');
        expect(asDie('')).toBe('');
    });
});

describe('asDicePair', () => {
    it('renders the 5e class_specific shape', () => {
        expect(asDicePair({ dice_count: 2, dice_value: 6 })).toBe('2d6');
    });

    it('renders the 2024 energy shape via key overrides', () => {
        expect(asDicePair({ energy_die_num: 4, energy_die_type: 6 }, 'energy_die_num', 'energy_die_type')).toBe('4d6');
    });

    it('handles a missing count', () => {
        expect(asDicePair({ dice_value: 6 })).toBe('d6');
    });

    it('returns empty string for absent input', () => {
        expect(asDicePair(null)).toBe('');
        expect(asDicePair({})).toBe('');
    });
});

describe('asFeet', () => {
    it('appends the unit', () => {
        expect(asFeet(10)).toBe('10 ft.');
    });

    it('does not double up a unit already present', () => {
        expect(asFeet('10 ft.')).toBe('10 ft.');
        expect(asFeet('5 feet')).toBe('5 feet');
    });

    it('accepts a custom unit', () => {
        expect(asFeet(10, 'm.')).toBe('10 m.');
    });

    it('returns empty string for absent input', () => {
        expect(asFeet(undefined)).toBe('');
        expect(asFeet('')).toBe('');
    });
});

describe('asPlus', () => {
    it('prefixes positive numbers', () => {
        expect(asPlus(2)).toBe('+2');
    });

    it('leaves zero and negatives alone', () => {
        expect(asPlus(0)).toBe('0');
        expect(asPlus(-3)).toBe('-3');
    });

    it('passes strings through untouched so prose is not mangled', () => {
        expect(asPlus('Dexterity modifier (when not wearing armor)')).toBe('Dexterity modifier (when not wearing armor)');
    });

    it('returns empty string for absent input', () => {
        expect(asPlus(undefined)).toBe('');
        expect(asPlus('')).toBe('');
    });
});

describe('asUses', () => {
    it('singularises at 1', () => {
        expect(asUses(1, 'use')).toBe('1 use');
    });

    it('pluralises otherwise', () => {
        expect(asUses(2, 'use')).toBe('2 uses');
        expect(asUses(0, 'use')).toBe('0 uses');
    });

    it('accepts an irregular plural', () => {
        expect(asUses(1, 'slot', 'slots')).toBe('1 slot');
        expect(asUses(3, 'slot', 'slots')).toBe('3 slots');
    });
});

describe('asLabel', () => {
    it('turns machine tokens into prose', () => {
        expect(asLabel('skill_check')).toBe('Skill check');
        expect(asLabel('recharge on roll')).toBe('Recharge on roll');
        expect(asLabel('long-rest')).toBe('Long rest');
    });

    it('returns empty string for absent input', () => {
        expect(asLabel(undefined)).toBe('');
        expect(asLabel('   ')).toBe('');
    });
});

describe('asRange', () => {
    it('renders a { normal, long } object', () => {
        expect(asRange({ normal: 20, long: 60 })).toBe('20/60 ft.');
    });

    it('renders a one-sided object', () => {
        expect(asRange({ normal: 5 })).toBe('5 ft.');
        expect(asRange({ long: 60 })).toBe('60 ft.');
    });

    it('renders a bare number', () => {
        expect(asRange(5)).toBe('5 ft.');
    });

    it('returns empty string for absent or empty input', () => {
        expect(asRange(undefined)).toBe('');
        expect(asRange({})).toBe('');
    });
});

describe('asList', () => {
    it('joins with commas', () => {
        expect(asList(['a', 'b', 'c'])).toBe('a, b, c');
    });

    it('returns empty string for empty or non-array input', () => {
        expect(asList([])).toBe('');
        expect(asList(undefined)).toBe('');
        expect(asList('nope')).toBe('');
    });
});

describe('hasValue', () => {
    it('treats 0 as a value', () => {
        expect(hasValue(0)).toBe(true);
    });

    it('treats empty string, empty array and empty object as no value', () => {
        expect(hasValue('')).toBe(false);
        expect(hasValue('   ')).toBe(false);
        expect(hasValue([])).toBe(false);
        expect(hasValue({})).toBe(false);
    });

    it('treats null and undefined as no value', () => {
        expect(hasValue(null)).toBe(false);
        expect(hasValue(undefined)).toBe(false);
    });

    it('treats populated values as present', () => {
        expect(hasValue('x')).toBe(true);
        expect(hasValue([1])).toBe(true);
        expect(hasValue({ a: 1 })).toBe(true);
        expect(hasValue(false)).toBe(true);
    });
});
