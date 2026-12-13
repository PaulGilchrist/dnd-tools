// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugifyRaceName, getSubraceKey, formatAbilityIncreaseAmount, formatAbilityPairs, getLanguages } from './raceUtils';
import { slugify } from './slug';

describe('slugifyRaceName', () => {
    // slugifyRaceName is an alias of the shared slugify — slug.test.js locks its behaviour.
    // One representative pin keeps the alias from silently diverging; full slug rules are not restated.
    it('delegates to the shared slugify', () => {
        expect(slugifyRaceName('Half-Elf')).toBe('half-elf');
        expect(slugifyRaceName("Kenku's Song")).toBe('kenkus-song');
        expect(slugifyRaceName(null)).toBe('');
    });
});

describe('getSubraceKey', () => {
    it('derives a stable key: normalised index when present, else the slugified name, else empty', () => {
        // An index that is not already a slug still normalises to one.
        expect(getSubraceKey({ index: 'hill-dwarf', name: 'Hill Dwarf' })).toBe('hill-dwarf');
        expect(getSubraceKey({ index: 'Lightfoot Halfling', name: 'x' })).toBe('lightfoot-halfling');
        // Dragonborn's 10 subraces (5e) carry no index, and NO 2024 subrace does.
        expect(getSubraceKey({ name: 'Black Dragonborn' })).toBe('black-dragonborn');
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
    it('signs non-negative numbers and keeps a negative number as-is', () => {
        expect(formatAbilityIncreaseAmount(1)).toBe('+1');
        expect(formatAbilityIncreaseAmount(2)).toBe('+2');
        expect(formatAbilityIncreaseAmount(-1)).toBe('-1');
    });

    // Ability Score Improvement carries the literal string 'variable'; "+variable" reads as a bug.
    it('expands the "variable" sentinel', () => {
        expect(formatAbilityIncreaseAmount('variable')).toBe('+1 or +2');
    });

    it('passes an unparseable value through and returns an empty string for nothing', () => {
        expect(formatAbilityIncreaseAmount('whatever')).toBe('whatever');
        expect(formatAbilityIncreaseAmount(undefined)).toBe('');
        expect(formatAbilityIncreaseAmount(null)).toBe('');
        expect(formatAbilityIncreaseAmount('')).toBe('');
    });
});

describe('formatAbilityPairs', () => {
    it('joins pairs and skips entries with no ability score', () => {
        expect(formatAbilityPairs([
            { ability_score: 'Strength', bonus: 2 },
            { ability_score: 'Dexterity', bonus: 1 },
        ])).toBe('Strength +2, Dexterity +1');
        expect(formatAbilityPairs([{ ability_score: 'Strength', bonus: 2 }, {}])).toBe('Strength +2');
    });

    it('returns an empty string for an empty, missing, or non-array list', () => {
        expect(formatAbilityPairs([])).toBe('');
        expect(formatAbilityPairs(null)).toBe('');
        expect(formatAbilityPairs('Strength')).toBe('');
    });
});

describe('getLanguages', () => {
    // Used by RaceItem2024.jsx, which every Races test mocks — this is the only coverage.
    it('prefers language_desc, joins the list otherwise, and returns null when there are none', () => {
        expect(getLanguages({ language_desc: 'Common and Dwarvish.', languages: ['Common', 'Dwarvish'] })).toBe('Common and Dwarvish.');
        expect(getLanguages({ languages: ['Common', 'Dwarvish'] })).toBe('Common, Dwarvish');
        expect(getLanguages({ languages: [] })).toBeNull();
        expect(getLanguages(null)).toBeNull();
    });
});