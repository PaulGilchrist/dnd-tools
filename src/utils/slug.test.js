import { describe, it, expect } from 'vitest';
import { slugify, normaliseIndexParam } from './slug';

describe('slugify', () => {
    it('lower-cases and trims', () => {
        expect(slugify('Human')).toBe('human');
        expect(slugify('  Elf  ')).toBe('elf');
    });

    it('turns spaces into single hyphens', () => {
        expect(slugify('Ability Score Improvement')).toBe('ability-score-improvement');
        expect(slugify('Wood  Elf')).toBe('wood-elf');
    });

    it('keeps an existing hyphen', () => {
        expect(slugify('Half-Elf')).toBe('half-elf');
    });

    it('drops apostrophes rather than leaving a gap', () => {
        expect(slugify("Kenku's Song")).toBe('kenkus-song');
        expect(slugify('Wood Elf’')).toBe('wood-elf');
    });

    it('trims leading and trailing hyphens', () => {
        expect(slugify('---Elf---')).toBe('elf');
    });

    it('returns an empty string for nothing', () => {
        expect(slugify('')).toBe('');
        expect(slugify(null)).toBe('');
        expect(slugify(undefined)).toBe('');
    });
});

describe('normaliseIndexParam', () => {
    // The whole point: a URL param and a card name must slugify to the same thing, or deep links
    // silently stop matching.
    it('matches the slugified name for a spaced param', () => {
        expect(normaliseIndexParam('Ability Score Improvement'))
            .toBe(slugify('Ability Score Improvement'));
    });

    it('matches for a hyphenated param', () => {
        expect(normaliseIndexParam('ability-score-improvement'))
            .toBe(slugify('Ability Score Improvement'));
    });

    it('is idempotent on an already-slugified param', () => {
        expect(normaliseIndexParam(normaliseIndexParam('Half-Elf'))).toBe('half-elf');
    });

    it('returns an empty string for nothing', () => {
        expect(normaliseIndexParam('')).toBe('');
        expect(normaliseIndexParam(null)).toBe('');
    });
});