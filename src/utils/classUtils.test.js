import { describe, it, expect } from 'vitest';
import { getPrerequisites, classHasSpellcasting, stripOptionCategory } from './classUtils';

describe('classHasSpellcasting', () => {
    it('is false for a null class', () => {
        expect(classHasSpellcasting(null)).toBe(false);
        expect(classHasSpellcasting(undefined)).toBe(false);
    });

    it('is true when a class level casts', () => {
        expect(classHasSpellcasting({ class_levels: [{ level: 1, spellcasting: { cantrips_known: 2 } }] })).toBe(true);
    });

    it('is true when only a subclass casts', () => {
        expect(classHasSpellcasting({
            class_levels: [{ level: 1 }],
            subclasses: [{ index: 'eldritch-knight', class_levels: [{ level: 3, spellcasting: {} }] }],
        })).toBe(true);
    });

    it('is true when the subclass object itself carries spellcasting (2024 majors)', () => {
        expect(classHasSpellcasting({
            class_levels: [{ level: 1 }],
            majors: [{ name: 'Warrior of Mercy', spellcasting: { cantrips_known: 0 } }],
        })).toBe(true);
    });

    it('is false for the 5e barbarian shape (placeholder ability, no casting anywhere)', () => {
        expect(classHasSpellcasting({
            spell_casting_ability: 'Intelligence',
            class_levels: Array.from({ length: 20 }, (_, i) => ({ level: i + 1 })),
            subclasses: [
                { index: 'berserker', class_levels: [{ level: 3 }] },
                { index: 'totem-warrior', class_levels: [{ level: 3 }] },
            ],
        })).toBe(false);
    });
});

describe('stripOptionCategory', () => {
    it('strips a leading "Category: " prefix', () => {
        expect(stripOptionCategory(['Fighting Style: Archery', 'Skill: Stealth'])).toEqual(['Archery', 'Stealth']);
    });

    it('leaves options without a prefix untouched', () => {
        expect(stripOptionCategory(['Pact of the Blade', 'Pact of the Chain'])).toEqual(['Pact of the Blade', 'Pact of the Chain']);
    });

    it('returns an empty array for non-array input', () => {
        expect(stripOptionCategory(undefined)).toEqual([]);
        expect(stripOptionCategory('nope')).toEqual([]);
    });

    it('passes non-string entries through', () => {
        expect(stripOptionCategory([null, 5])).toEqual([null, 5]);
    });
});

describe('getPrerequisites', () => {
    it('drops level prerequisites (they render as nothing)', () => {
        expect(getPrerequisites([{ type: 'level', index: 'cleric-1', name: 'Cleric 1' }])).toBe('');
    });

    it('returns empty string for no prerequisites', () => {
        expect(getPrerequisites([])).toBe('');
        expect(getPrerequisites(undefined)).toBe('');
    });

    it('falls back to "<type> <value>" for an unrecognised prerequisite type', () => {
        expect(getPrerequisites([{ type: 'weapon', weapon: 'Longsword' }])).toBe('weapon Longsword');
    });
});
