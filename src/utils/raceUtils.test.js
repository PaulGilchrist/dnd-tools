import { describe, it, expect } from 'vitest';
import { slugifyRaceName, formatAbilityIncreaseAmount, formatAbilityPairs } from './raceUtils';

describe('slugifyRaceName', () => {
    it('slugifies a simple name', () => {
        expect(slugifyRaceName('Human')).toBe('human');
        expect(slugifyRaceName('Dragonborn')).toBe('dragonborn');
    });

    it('keeps an existing hyphen', () => {
        expect(slugifyRaceName('Half-Elf')).toBe('half-elf');
        expect(slugifyRaceName('Half-Orc')).toBe('half-orc');
    });

    it('collapses spaces and punctuation into single hyphens', () => {
        expect(slugifyRaceName('Wood  Elf')).toBe('wood-elf');
        expect(slugifyRaceName("Kenku's Song")).toBe('kenkus-song');
    });

    it('trims leading and trailing hyphens', () => {
        expect(slugifyRaceName('  Elf  ')).toBe('elf');
    });

    it('returns an empty string for nothing', () => {
        expect(slugifyRaceName('')).toBe('');
        expect(slugifyRaceName(undefined)).toBe('');
        expect(slugifyRaceName(null)).toBe('');
    });

    it('produces distinct ids for every 2024 race name', () => {
        // 2024/races.json has no `index`, so the slug is the only key available.
        const names = ['Aasimar', 'Dragonborn', 'Dwarf', 'Elf', 'Gnome', 'Halfling',
            'Human', 'Orc', 'Tiefling', 'Wood Elf'];
        const slugs = names.map(slugifyRaceName);
        expect(new Set(slugs).size).toBe(slugs.length);
    });
});

describe('formatAbilityIncreaseAmount', () => {
    it('signs a positive number', () => {
        expect(formatAbilityIncreaseAmount(1)).toBe('+1');
        expect(formatAbilityIncreaseAmount(2)).toBe('+2');
    });

    it('keeps a negative number as-is', () => {
        expect(formatAbilityIncreaseAmount(-1)).toBe('-1');
    });

    // Ability Score Improvement carries the literal string 'variable'; "+variable" reads as a bug.
    it('expands the "variable" sentinel', () => {
        expect(formatAbilityIncreaseAmount('variable')).toBe('+1 or +2');
    });

    it('passes an unparseable value through', () => {
        expect(formatAbilityIncreaseAmount('whatever')).toBe('whatever');
    });

    it('returns an empty string for nothing', () => {
        expect(formatAbilityIncreaseAmount(undefined)).toBe('');
        expect(formatAbilityIncreaseAmount(null)).toBe('');
        expect(formatAbilityIncreaseAmount('')).toBe('');
    });
});

describe('formatAbilityPairs', () => {
    it('joins pairs', () => {
        expect(formatAbilityPairs([
            { ability_score: 'Strength', bonus: 2 },
            { ability_score: 'Dexterity', bonus: 1 },
        ])).toBe('Strength +2, Dexterity +1');
    });

    it('skips entries with no ability score', () => {
        expect(formatAbilityPairs([{ ability_score: 'Strength', bonus: 2 }, {}])).toBe('Strength +2');
    });

    it('returns an empty string for nothing', () => {
        expect(formatAbilityPairs([])).toBe('');
        expect(formatAbilityPairs(null)).toBe('');
    });
});
