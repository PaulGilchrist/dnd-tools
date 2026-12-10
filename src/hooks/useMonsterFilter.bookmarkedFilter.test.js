import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Regression tests for the "Not Bookmarked" filter option (value 'false'),
// which used to behave identically to "Bookmarked Only" ('true') because the
// predicate treated ANY non-'All' value as "require bookmarked".
// See .opencode/plans/resolved/bug-monster-not-bookmarked-filter-inverted.md.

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

describe('useMonsterFilter — bookmarked filter option values', () => {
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

    it("'false' (Not Bookmarked) shows unbookmarked monsters only", () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('bookmarked', 'false');
        });

        const bookmarkedMonster = createMonster({ index: 'aarakocra', bookmarked: true });
        const unbookmarkedMonster = createMonster({ index: 'gas-spore', bookmarked: false });

        expect(result.current.showMonster(unbookmarkedMonster)).toBe(true);
        expect(result.current.showMonster(bookmarkedMonster)).toBe(false);
    });

    it("'false' (Not Bookmarked) is not identical to 'true' (Bookmarked Only)", () => {
        const bookmarkedMonster = createMonster({ bookmarked: true });
        const unbookmarkedMonster = createMonster({ bookmarked: false });

        const { result: notBookmarked } = renderHook(() => useMonsterFilter());
        act(() => {
            notBookmarked.current.updateFilter('bookmarked', 'false');
        });

        const { result: bookmarkedOnly } = renderHook(() => useMonsterFilter());
        act(() => {
            bookmarkedOnly.current.updateFilter('bookmarked', 'true');
        });

        // The two options must return disjoint sets — the pre-fix bug made
        // 'false' return exactly the bookmarked set, same as 'true'.
        expect(notBookmarked.current.showMonster(bookmarkedMonster)).toBe(false);
        expect(bookmarkedOnly.current.showMonster(bookmarkedMonster)).toBe(true);
        expect(notBookmarked.current.showMonster(unbookmarkedMonster)).toBe(true);
        expect(bookmarkedOnly.current.showMonster(unbookmarkedMonster)).toBe(false);
    });

    it("'true' (Bookmarked Only) still shows bookmarked monsters only", () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('bookmarked', 'true');
        });

        expect(result.current.showMonster(createMonster({ bookmarked: true }))).toBe(true);
        expect(result.current.showMonster(createMonster({ bookmarked: false }))).toBe(false);
    });

    it("legacy 'Bookmarked' value keeps its Bookmarked Only meaning", () => {
        // The pre-refactor monster filter UI persisted the literal 'Bookmarked'
        // (FilterControls.jsx bookmarkedOptions = ['Bookmarked']); it must not
        // regress to a no-op or invert.
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('bookmarked', 'Bookmarked');
        });

        expect(result.current.showMonster(createMonster({ bookmarked: true }))).toBe(true);
        expect(result.current.showMonster(createMonster({ bookmarked: false }))).toBe(false);
    });

    it("'All' shows both bookmarked and unbookmarked monsters", () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('bookmarked', 'All');
        });

        expect(result.current.showMonster(createMonster({ bookmarked: true }))).toBe(true);
        expect(result.current.showMonster(createMonster({ bookmarked: false }))).toBe(true);
    });

    it("'false' (Not Bookmarked) works with the 2024 monster shape", () => {
        const { result } = renderHook(() => useMonsterFilter({ ruleVersion: '2024' }));
        act(() => {
            result.current.updateFilter('bookmarked', 'false');
        });

        const monster2024 = {
            index: 'goblin',
            name: 'Goblin',
            challenge_rating: 1,
            environment: 'Underground',
            size: 'Small',
            type: 'Humanoid',
            xp: 50,
            bookmarked: false,
        };

        expect(result.current.showMonster(monster2024)).toBe(true);
        expect(result.current.showMonster({ ...monster2024, bookmarked: true })).toBe(false);
    });
});