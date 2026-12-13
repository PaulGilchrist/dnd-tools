// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { slugify, normaliseIndexParam } from './slug';

describe('slugify', () => {
    it('lower-cases and trims', () => {
        expect(slugify('Human')).toBe('human');
        expect(slugify('  Elf  ')).toBe('elf');
    });

    it('collapses any run of separators into one hyphen and trims the ends', () => {
        expect(slugify('Ability Score Improvement')).toBe('ability-score-improvement');
        expect(slugify('Wood  Elf')).toBe('wood-elf');
        expect(slugify('Half-Elf')).toBe('half-elf');
        expect(slugify('---Elf---')).toBe('elf');
    });

    it('drops apostrophes rather than leaving a gap', () => {
        expect(slugify("Kenku's Song")).toBe('kenkus-song');
        expect(slugify('Wood Elf\u2019')).toBe('wood-elf');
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
    it.each([
        ['spaced', 'Ability Score Improvement'],
        ['hyphenated', 'ability-score-improvement'],
        ['upper-case with messy spacing', '  ABILITY   SCORE  improvement '],
    ])('normalises the %s param to the same slug as the name', (_label, param) => {
        const slug = slugify('Ability Score Improvement');
        expect(normaliseIndexParam(param)).toBe(slug);
        // Re-normalising the slug must not change it — deep links round-trip.
        expect(normaliseIndexParam(slug)).toBe(slug);
    });

    it('returns an empty string for nothing', () => {
        expect(normaliseIndexParam('')).toBe('');
        expect(normaliseIndexParam(null)).toBe('');
    });
});