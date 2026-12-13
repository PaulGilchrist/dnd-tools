// @maintained-by-ai 2026-12-13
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

    it('is safe on malformed input: non-array yields [], non-string entries pass through', () => {
        expect(stripOptionCategory(undefined)).toEqual([]);
        expect(stripOptionCategory('nope')).toEqual([]);
        expect(stripOptionCategory([null, 5])).toEqual([null, 5]);
    });
});

describe('getPrerequisites', () => {
    it('renders a feature prerequisite from the real {index, name, type} data shape', () => {
        // Exact on-disk shape from public/data/classes.json (subclasses[*].spells[*].prerequisites):
        // {index, name, type} with NO `feature` key — the old prerequisite.feature.substring(14)
        // crashed here with "Cannot read properties of undefined (reading 'substring')".
        expect(getPrerequisites([{
            index: 'circle-of-the-land-arctic',
            type: 'feature',
            name: 'Circle of the Land: Arctic',
        }])).toBe('feature Circle of the Land: Arctic');
    });

    it('drops a feature prerequisite that has no name instead of crashing', () => {
        expect(getPrerequisites([{ type: 'feature' }])).toBe('');
    });

    it('renders a spell prerequisite from the {index, name, type} shape', () => {
        // Hypothetical shape: no spell-type prerequisites exist on disk yet (feature.prerequisites
        // is never populated either), so this mirrors the 5e API's {index, name, type} convention
        // rather than an observed file. The old body prerequisite.spell.substring(12) would
        // crash on the real shape; case 'Spell' was also mis-capitalized and unreachable.
        expect(getPrerequisites([{
            index: 'flaming-sphere',
            type: 'spell',
            name: 'Flaming Sphere',
        }])).toBe('spell Flaming Sphere');
    });

    it('drops a spell prerequisite that has no name instead of crashing', () => {
        expect(getPrerequisites([{ type: 'spell' }])).toBe('');
    });

    it('renders a proficiency prerequisite from the {index, name, type} shape', () => {
        // Hypothetical shape: no proficiency-type prerequisites exist on disk yet (prerequisites
        // in public/data/classes.json are level/feature only), so this mirrors the 5e API's
        // {index, name, type} convention rather than an observed file. The old body
        // prerequisite.proficiency.substring(19) hardcoded a prefix offset into a fabricated
        // 'proficiency:...' string; on any real shape it produced garbage (or crashed).
        expect(getPrerequisites([{
            index: 'martial-weapons',
            type: 'proficiency',
            name: 'Martial Weapons',
        }])).toBe('proficiency Martial Weapons');
    });

    it('drops a proficiency prerequisite that has no name instead of crashing', () => {
        expect(getPrerequisites([{ type: 'proficiency' }])).toBe('');
    });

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