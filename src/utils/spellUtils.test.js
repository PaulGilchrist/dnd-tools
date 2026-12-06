import { describe, it, expect } from 'vitest';
import {
    LAND_TYPE_ORDER,
    groupSpellsByLandType,
    formatAreaOfEffect,
    ordinalLevel,
    formatScalingMap,
    formatStatusEffect,
} from './spellUtils';

describe('LAND_TYPE_ORDER', () => {
    it('lists the four 2024 Circle of the Land land types', () => {
        expect(LAND_TYPE_ORDER).toEqual(['arid', 'polar', 'temperate', 'tropical']);
    });
});

describe('groupSpellsByLandType', () => {
    it('returns an empty array for empty or non-array input', () => {
        expect(groupSpellsByLandType([])).toEqual([]);
        expect(groupSpellsByLandType(undefined)).toEqual([]);
        expect(groupSpellsByLandType(null)).toEqual([]);
    });

    it('orders groups by LAND_TYPE_ORDER regardless of input order', () => {
        const spells = [
            { name: 'Ice Storm', level: 5, landType: 'polar' },
            { name: 'Blur', level: 3, landType: 'arid' },
            { name: 'Wind Wall', level: 3, landType: 'tropical' },
            { name: 'Barkskin', level: 2, landType: 'temperate' },
        ];

        const groups = groupSpellsByLandType(spells);

        expect(groups.map((group) => group.landType))
            .toEqual(['arid', 'polar', 'temperate', 'tropical']);
        expect(groups.map((group) => group.label))
            .toEqual(['Arid', 'Polar', 'Temperate', 'Tropical']);
    });

    it('omits land types with no spells', () => {
        const groups = groupSpellsByLandType([
            { name: 'Blur', level: 3, landType: 'arid' },
            { name: 'Ice Storm', level: 5, landType: 'polar' },
        ]);

        expect(groups.map((group) => group.landType)).toEqual(['arid', 'polar']);
    });

    it('appends an unrecognised land type alphabetically after the known ones', () => {
        const groups = groupSpellsByLandType([
            { name: 'Blur', level: 3, landType: 'arid' },
            { name: 'Web', level: 2, landType: 'underdark' },
            { name: 'Entangle', level: 1, landType: 'zeal' },
        ]);

        expect(groups.map((group) => group.landType)).toEqual(['arid', 'underdark', 'zeal']);
        expect(groups[1].label).toBe('Underdark');
    });

    it('collects spells without a landType into a trailing "Other" group', () => {
        const groups = groupSpellsByLandType([
            { name: 'Barkskin', level: 2 },
            { name: 'Blur', level: 3, landType: 'arid' },
            { name: 'Moonbeam', level: 3 },
        ]);

        expect(groups.map((group) => group.landType)).toEqual(['arid', null]);
        const other = groups[1];
        expect(other.label).toBe('Other');
        expect(other.spells.map((spell) => spell.name)).toEqual(['Barkskin', 'Moonbeam']);
    });

    it('keeps every spell exactly once', () => {
        const spells = [
            { name: 'A', level: 1, landType: 'arid' },
            { name: 'B', level: 1 },
            { name: 'C', level: 1, landType: 'polar' },
            { name: 'D', level: 1, landType: 'arid' },
        ];

        const total = groupSpellsByLandType(spells).reduce((sum, group) => sum + group.spells.length, 0);
        expect(total).toBe(spells.length);
    });

    it('ignores null entries in the input', () => {
        const groups = groupSpellsByLandType([null, { name: 'Blur', level: 3, landType: 'arid' }]);

        expect(groups).toHaveLength(1);
        expect(groups[0].spells).toHaveLength(1);
    });
});
describe('formatAreaOfEffect', () => {
    // Bug A3: the old renderer did `${size} foot ${type}` for both versions, producing
    // "5-foot-radius foot" on every 2024 spell.
    it('formats the 5e numeric shape', () => {
        expect(formatAreaOfEffect({ type: 'cube', size: 20 })).toBe('20-foot cube');
        expect(formatAreaOfEffect({ type: 'sphere', size: 10 })).toBe('10-foot sphere');
        expect(formatAreaOfEffect({ type: 'line', size: 60 })).toBe('60-foot line');
    });

    it('formats the 2024 string shape', () => {
        expect(formatAreaOfEffect({ shape: 'sphere', size: '5-foot-radius' }))
            .toBe('5-foot-radius sphere');
        expect(formatAreaOfEffect({ shape: 'cone', size: '15-foot' })).toBe('15-foot cone');
    });

    it('does not repeat a shape the size string already carries', () => {
        expect(formatAreaOfEffect({ shape: 'cube', size: '20-foot Cube' })).toBe('20-foot Cube');
        expect(formatAreaOfEffect({ shape: 'square', size: '1 mile square' })).toBe('1 mile square');
    });

    it('handles a half-specified area', () => {
        expect(formatAreaOfEffect({ shape: 'emanation' })).toBe('Emanation');
        expect(formatAreaOfEffect({ size: '10-foot' })).toBe('10-foot');
    });

    it('returns an empty string for nothing', () => {
        expect(formatAreaOfEffect(null)).toBe('');
        expect(formatAreaOfEffect(undefined)).toBe('');
        expect(formatAreaOfEffect({})).toBe('');
    });
});

describe('ordinalLevel', () => {
    it('suffixes correctly', () => {
        expect(ordinalLevel(1)).toBe('1st');
        expect(ordinalLevel(2)).toBe('2nd');
        expect(ordinalLevel(3)).toBe('3rd');
        expect(ordinalLevel(4)).toBe('4th');
        expect(ordinalLevel(11)).toBe('11th');
        expect(ordinalLevel(12)).toBe('12th');
        expect(ordinalLevel(13)).toBe('13th');
        expect(ordinalLevel(21)).toBe('21st');
    });

    it('passes a non-integer through', () => {
        expect(ordinalLevel('any')).toBe('any');
    });
});

describe('formatScalingMap', () => {
    it('renders a slot-level map lowest first', () => {
        expect(formatScalingMap({ '3': '10', '2': '5', '10': '40' })).toBe(
            '5 (2nd level), 10 (3rd level), 40 (10th level)'
        );
    });

    // Magic Missile's damage_at_slot_level is "1d4 + 1" at all nine levels; printing it nine times
    // is noise. Consecutive equal values collapse into a range.
    it('collapses a run of identical values', () => {
        const map = {};
        for (let level = 1; level <= 9; level += 1) map[String(level)] = '1d4 + 1';
        expect(formatScalingMap(map)).toBe('1d4 + 1 (1st-9th level)');
    });

    it('collapses only consecutive runs', () => {
        expect(formatScalingMap({ '1': 'a', '2': 'a', '3': 'b' })).toBe('a (1st-2nd level), b (3rd level)');
    });

    it('sorts numerically, not lexicographically', () => {
        const map = { '10': '9', '2': '5', '9': '8' };
        expect(formatScalingMap(map)).toBe('5 (2nd level), 8 (9th level), 9 (10th level)');
    });

    it('accepts a custom unit', () => {
        expect(formatScalingMap({ '1': '1d6', '5': '2d6' }, { unit: 'character level' }))
            .toBe('1d6 (1st character level), 2d6 (5th character level)');
    });

    it('skips empty values', () => {
        expect(formatScalingMap({ '1': '', '2': '5' })).toBe('5 (2nd level)');
    });

    it('returns an empty string for nothing', () => {
        expect(formatScalingMap(null)).toBe('');
        expect(formatScalingMap({})).toBe('');
        expect(formatScalingMap([])).toBe('');
    });
});

describe('formatStatusEffect', () => {
    it('title-cases a 5e string', () => {
        expect(formatStatusEffect('charmed')).toBe('Charmed');
        expect(formatStatusEffect('Charmed')).toBe('Charmed');
    });

    // 2024 uses objects carrying engine tokens on seven spells; there is no prose for them.
    it('renders an object as labelled key/value pairs', () => {
        expect(formatStatusEffect({ effect: 'speed_halved', condition: 'slow' }))
            .toBe('Effect: Speed halved, Condition: Slow');
    });

    it('renders a single-key object', () => {
        expect(formatStatusEffect({ effect: 'no_reactions' })).toBe('Effect: No reactions');
    });

    it('keeps a numeric value', () => {
        expect(formatStatusEffect({ effect: 'ac_penalty', value: -2 }))
            .toBe('Effect: Ac penalty, Value: -2');
    });

    it('skips empty entries inside an object', () => {
        expect(formatStatusEffect({ effect: 'x', value: null })).toBe('Effect: X');
    });

    it('returns an empty string for nothing', () => {
        expect(formatStatusEffect(null)).toBe('');
        expect(formatStatusEffect(undefined)).toBe('');
        expect(formatStatusEffect('')).toBe('');
    });
});
