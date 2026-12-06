import { describe, it, expect } from 'vitest';
import { LAND_TYPE_ORDER, groupSpellsByLandType } from './spellUtils';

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