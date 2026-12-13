// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Regression tests for the Size filter, which used exact case-sensitive
// string equality (`filter.size !== monster.size`). That hid:
//   - Gas Spore (`public/data/monsters.json` stores lowercase "large") under
//     the "Large" option, and
//   - the 10 compound-size monsters ("Medium or Small": Aberrant Cultist,
//     Bandit, Assassin, Archmage, …) under BOTH "Medium" and "Small".
// See .opencode/plans/resolved/bug-monster-size-filter-exact-match.md.

const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();

vi.mock('../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides: the REAL sanitizeFilter (and key
    // strings) flow through so hand-mirrored copies can't go stale; only the
    // storage functions are replaced, delegating to the module-scope vi.fn
    // instances the tests drive.
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: (key) => mockGetLocalStorageItem(key),
        setLocalStorageItem: () => mockSetLocalStorageItem(),
    };
});

import { useMonsterFilter } from './useMonsterFilter';

describe('useMonsterFilter — size filter', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const createMonster = (overrides = {}) => ({
        index: 'goblin',
        name: 'Goblin',
        challenge_rating: 1,
        environments: ['Underground'],
        size: 'Small',
        type: 'Humanoid',
        xp: 50,
        bookmarked: false,
        ...overrides,
    });

    const filterBySize = (size) => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('size', size);
        });
        return result;
    };

    it('matches case-insensitively regardless of which side is lowercased', () => {
        // monsters.json: gas-spore has "size": "large" — the only lowercase
        // entry of 636. The pre-fix exact-equality predicate hid it under
        // both "Large" and "LARGE".
        const gasSpore = createMonster({ index: 'gas-spore', size: 'large' });
        const ogre = createMonster({ index: 'ogre', size: 'Large' });

        expect(filterBySize('Large').current.showMonster(gasSpore)).toBe(true);
        expect(filterBySize('LARGE').current.showMonster(gasSpore)).toBe(true);
        expect(filterBySize('large').current.showMonster(ogre)).toBe(true);
    });

    it('matches a compound "Medium or Small" size under BOTH options, not others', () => {
        // 10 monsters (bandit, assassin, archmage, …) store "Medium or
        // Small"; the pre-fix predicate hid them under every size option.
        const bandit = createMonster({ index: 'bandit', size: 'Medium or Small' });

        expect(filterBySize('Medium').current.showMonster(bandit)).toBe(true);
        expect(filterBySize('Small').current.showMonster(bandit)).toBe(true);
        expect(filterBySize('Large').current.showMonster(bandit)).toBe(false);
        expect(filterBySize('Tiny').current.showMonster(bandit)).toBe(false);
    });

    it('single sizes still exclude non-matches', () => {
        const { current } = filterBySize('Medium');

        expect(current.showMonster(createMonster({ size: 'Medium' }))).toBe(true);
        expect(current.showMonster(createMonster({ size: 'Small' }))).toBe(false);
        expect(current.showMonster(createMonster({ size: 'Large' }))).toBe(false);
    });

    it("'All' bypasses size matching for every size shape", () => {
        // Guards the 'All' sentinel: if it lost its bypass, every monster
        // would be compared against the literal size "all".
        const { current } = filterBySize('All');

        expect(current.showMonster(createMonster({ size: 'Medium or Small' }))).toBe(true);
        expect(current.showMonster(createMonster({ size: 'large' }))).toBe(true);
        expect(current.showMonster(createMonster({ size: 'Gargantuan' }))).toBe(true);
    });
});
