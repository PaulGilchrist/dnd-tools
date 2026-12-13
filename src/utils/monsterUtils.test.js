// @maintained-by-ai 2026-12-13
/**
 * Behavioral tests for the shared monsterUtils helpers.
 * - getNameString: joins monster name/immunity lists for display (MonsterDefenses etc.).
 * - parseChallengeRating: the ONLY parser for CR strings ("1/2" is a string in the
 *   monster dataset); the hook tests only use it as an expectation helper, so its
 *   parsing branches are pinned here directly.
 * getMonsterImageUrl is covered more strongly by monsterImages.test.js (sweeps every
 * real monster index → art file), so it is deliberately not duplicated here.
 */
import { describe, it, expect } from 'vitest';
import { getNameString, parseChallengeRating } from './monsterUtils';

describe('getNameString', () => {
    it('returns empty string for nullish or empty input', () => {
        expect(getNameString(null)).toBe('');
        expect(getNameString(undefined)).toBe('');
        expect(getNameString([])).toBe('');
    });

    it("joins entries with ', ' and never leaves a trailing comma", () => {
        expect(getNameString(['Goblin'])).toBe('Goblin');
        expect(getNameString(['Goblin', 'Orc', 'Wolf'])).toBe('Goblin, Orc, Wolf');
    });
});

describe('parseChallengeRating', () => {
    it.each([
        ['1/2', 0.5],
        ['3', 3],
        [2.5, 2.5],
        ['', 0],
        ['flyby', 0],
        ['1/0', 0],
    ])('parses %p as %p', (cr, expected) => {
        expect(parseChallengeRating(cr)).toBe(expected);
    });
});
