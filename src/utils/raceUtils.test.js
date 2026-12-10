import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugifyRaceName, getSubraceKey, formatAbilityIncreaseAmount, formatAbilityPairs } from './raceUtils';
import { slugify } from './slug';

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

describe('getSubraceKey', () => {
    it('prefers the index field (most 5e subraces carry one)', () => {
        expect(getSubraceKey({ index: 'hill-dwarf', name: 'Hill Dwarf' })).toBe('hill-dwarf');
        // An index that is not already a slug still normalises to one.
        expect(getSubraceKey({ index: 'Lightfoot Halfling', name: 'x' })).toBe('lightfoot-halfling');
    });

    it('falls back to the slugified name when there is no index', () => {
        // Dragonborn's 10 subraces (5e) carry no index, and NO 2024 subrace does.
        expect(getSubraceKey({ name: 'Black Dragonborn' })).toBe('black-dragonborn');
        expect(getSubraceKey({ name: 'Cloud Giant' })).toBe('cloud-giant');
    });

    it('returns an empty string for nothing', () => {
        expect(getSubraceKey({})).toBe('');
        expect(getSubraceKey(null)).toBe('');
        expect(getSubraceKey(undefined)).toBe('');
    });

    // Id-uniqueness lock at the DATA level: the rendered races document carries race
    // card ids AND subrace element ids (docs/test-setup-playbook.md id-uniqueness
    // pattern) — a subrace key colliding with any race key would make getElementById
    // ambiguous. Checked against the real rosters so a future data addition that
    // collides fails here, not silently in the browser.
    it('produces keys unique across every race AND subrace in both real rosters', () => {
        const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');
        const readRaces = (file) => JSON.parse(readFileSync(resolve(DATA_ROOT, file), 'utf8'));
        const races5e = readRaces('races.json');
        const races2024 = readRaces('2024/races.json');
        expect(races5e.length).toBeGreaterThan(0);
        expect(races2024.length).toBeGreaterThan(0);

        for (const races of [races5e, races2024]) {
            const keys = [];
            for (const race of races) {
                // Mirror the app's keyRace: slugify(index) when present, else name slug.
                keys.push(race.index ? slugify(race.index) : slugifyRaceName(race.name));
                for (const subrace of race.subraces || []) {
                    keys.push(getSubraceKey(subrace));
                }
            }
            expect(keys.every((key) => key !== '')).toBe(true);
            expect(new Set(keys).size).toBe(keys.length);
        }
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
