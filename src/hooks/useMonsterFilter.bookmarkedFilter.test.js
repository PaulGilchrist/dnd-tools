// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Hook-level coverage of showMonster's bookmarked branch (regression:
// 'false' / "Not Bookmarked" used to behave identically to 'true' because
// ANY non-'All' value required a bookmark — see
// .opencode/plans/resolved/bug-monster-not-bookmarked-filter-inverted.md).
//
// Intentionally narrow: the legacy 'Bookmarked' literal through
// updateFilter (5e + 2024 shapes) and load-time normalization live in
// useMonsterFilter.test.js; the shared predicate + value vocabulary live
// in utils/bookmarkedFilter.test.js. The bookmarked branch in showMonster
// is shape-agnostic, so one monster shape suffices here.

const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();

vi.mock('../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides: the REAL sanitizeFilter (and key
    // strings) flow through so hand-mirrored copies can't go stale; only the
    // storage functions are replaced, delegating to the module-scope vi.fn
    // instances so the hook loads from an empty, deterministic store.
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

    const createMonster = (bookmarked) => ({
        index: 'goblin',
        name: 'Goblin',
        challenge_rating: 1,
        environments: ['Underground'],
        size: 'Small',
        type: 'Humanoid',
        xp: 50,
        bookmarked,
    });

    // Each row pins the FULL visible set for one option value: whether a
    // bookmarked and an unbookmarked monster are shown. The pre-fix bug made
    // the 'false' row identical to the 'true' row (both showed only
    // bookmarked monsters), so the table locks the regression directly.
    it.each([
        // [option value, bookmarked monster shown?, unbookmarked monster shown?]
        ['All', true, true],
        ['true', true, false],
        ['false', false, true],
    ])("value '%s' → bookmarked shown: %s, unbookmarked shown: %s", (value, bookmarkedShown, unbookmarkedShown) => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('bookmarked', value);
        });

        expect(result.current.showMonster(createMonster(true))).toBe(bookmarkedShown);
        expect(result.current.showMonster(createMonster(false))).toBe(unbookmarkedShown);
    });
});
