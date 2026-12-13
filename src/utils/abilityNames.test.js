// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { fullAbilityName, abilityAbbreviation, ABILITY_ORDER } from './abilityNames';

describe('fullAbilityName', () => {
    it('maps every abbreviation, in any case', () => {
        expect(fullAbilityName('STR')).toBe('Strength');
        expect(fullAbilityName('str')).toBe('Strength');
        expect(fullAbilityName('Str')).toBe('Strength');
        expect(fullAbilityName('DEX')).toBe('Dexterity');
        expect(fullAbilityName('CON')).toBe('Constitution');
        expect(fullAbilityName('INT')).toBe('Intelligence');
        expect(fullAbilityName('WIS')).toBe('Wisdom');
        expect(fullAbilityName('CHA')).toBe('Charisma');
    });

    it('normalises a full name to title case', () => {
        expect(fullAbilityName('strength')).toBe('Strength');
        expect(fullAbilityName('STRENGTH')).toBe('Strength');
        expect(fullAbilityName('Wisdom')).toBe('Wisdom');
    });

    it('trims surrounding whitespace', () => {
        expect(fullAbilityName('  WIS  ')).toBe('Wisdom');
    });

    it('title-cases an unknown token rather than dropping it', () => {
        expect(fullAbilityName('healer')).toBe('Healer');
    });

    it('returns an empty string for nothing', () => {
        expect(fullAbilityName('')).toBe('');
        expect(fullAbilityName('   ')).toBe('');
        expect(fullAbilityName(null)).toBe('');
        expect(fullAbilityName(undefined)).toBe('');
    });
});

describe('abilityAbbreviation', () => {
    it('maps a full name back to its abbreviation', () => {
        expect(abilityAbbreviation('Strength')).toBe('STR');
        expect(abilityAbbreviation('charisma')).toBe('CHA');
    });

    it('is idempotent on an abbreviation', () => {
        expect(abilityAbbreviation('DEX')).toBe('DEX');
    });

    it('upper-cases an unknown token', () => {
        expect(abilityAbbreviation('healer')).toBe('HEALER');
    });

    it('returns an empty string for nothing', () => {
        expect(abilityAbbreviation('')).toBe('');
        expect(abilityAbbreviation('   ')).toBe('');
        expect(abilityAbbreviation(null)).toBe('');
        expect(abilityAbbreviation(undefined)).toBe('');
    });
});

describe('ABILITY_ORDER', () => {
    it('lists the six abilities in canonical order', () => {
        expect(ABILITY_ORDER).toEqual(['str', 'dex', 'con', 'int', 'wis', 'cha']);
    });
});