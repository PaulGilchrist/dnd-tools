import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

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
        setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
    };
});

import { useMonsterFilter } from './useMonsterFilter';

describe('useMonsterFilter', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('initializes with default filter values', () => {
        const { result } = renderHook(() => useMonsterFilter());
        expect(result.current.filter).toEqual({
            bookmarked: 'All',
            challengeRatingMin: 0,
            challengeRatingMax: 30,
            name: '',
            size: 'All',
            type: 'All',
            xpMin: 0,
            xpMax: 155000,
        });
    });

    it('loads filter from localStorage on mount', () => {
        const savedFilter = { bookmarked: 'Bookmarked', name: 'goblin' };
        mockGetLocalStorageItem.mockReturnValueOnce(savedFilter);
        const { result } = renderHook(() => useMonsterFilter());
        // The legacy 'Bookmarked' value loads normalized to 'true' (same
        // Bookmarked Only meaning, and the value the bookmarked <select>
        // can actually display); other saved fields load unchanged.
        expect(result.current.filter).toMatchObject({ bookmarked: 'true', name: 'goblin' });
    });

    it('persists the normalized legacy bookmarked value on mount', () => {
        mockGetLocalStorageItem.mockReturnValueOnce({ bookmarked: 'Bookmarked', name: 'goblin' });
        renderHook(() => useMonsterFilter());
        // The hook's mount-time save writes the normalized filter, so the
        // stored value and the <select> agree after the next reload.
        expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'monsterFilter',
            expect.objectContaining({ bookmarked: 'true', name: 'goblin' })
        );
    });

    // Regression (2026-12-09): the environment filter UI was removed in
    // commit 33a6b96, but users' persisted monsterFilter objects can still
    // carry an `environment` key. sanitizeFilter keeps only default keys, so
    // the stale key is dropped on load — the saved live fields still apply
    // and showMonster still filters.
    it('tolerates a stale persisted filter carrying a removed environment key', () => {
        mockGetLocalStorageItem.mockReturnValueOnce({
            bookmarked: 'All',
            challengeRatingMin: 0,
            challengeRatingMax: 30,
            environment: 'Underground',
            name: '',
            size: 'All',
            type: 'Humanoid',
            xpMin: 0,
            xpMax: 150000,
        });
        const { result } = renderHook(() => useMonsterFilter());

        // Stale key dropped; the saved live field loads…
        expect(result.current.filter).not.toHaveProperty('environment');
        expect(result.current.filter.type).toBe('Humanoid');

        // …and filtering still works against it.
        const humanoid = { index: 'a', name: 'A', challenge_rating: 1, size: 'Small', type: 'Humanoid', xp: 50, bookmarked: false };
        const beast = { ...humanoid, index: 'b', name: 'B', type: 'Beast' };
        expect(result.current.showMonster(humanoid)).toBe(true);
        expect(result.current.showMonster(beast)).toBe(false);
    });

    it('uses initialFilter when no saved filter exists', () => {
        const { result } = renderHook(() => useMonsterFilter({ initialFilter: { name: 'orc' } }));
        expect(result.current.filter.name).toBe('orc');
    });

    it('uses the monster filter storage key', () => {
        mockGetLocalStorageItem.mockReturnValueOnce(null);
        renderHook(() => useMonsterFilter());
        expect(mockGetLocalStorageItem).toHaveBeenCalledWith('monsterFilter');
    });

    // Regression (2026-12-10): wrong-typed persisted fields (hand-edited or
    // foreign-app writes, e.g. `name: 123`) used to reach showMonster —
    // `filter.name.toLowerCase()` threw a TypeError into the ErrorBoundary,
    // stickily (Try again reloaded the same corrupt value). The real
    // sanitizeFilter (flowing through the importOriginal mock above) repairs
    // wrong-typed fields to type-appropriate defaults at load.
    it('repairs wrong-typed persisted fields so showMonster never receives them', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockGetLocalStorageItem.mockReturnValueOnce({
            bookmarked: 'All',
            challengeRatingMin: 'abc',
            challengeRatingMax: {},
            name: 123,
            size: 'All',
            type: 'All',
            xpMin: 0,
            xpMax: 150000,
        });
        const { result } = renderHook(() => useMonsterFilter());

        // Wrong-typed fields repaired to their defaults…
        expect(result.current.filter.name).toBe('');
        expect(result.current.filter.challengeRatingMin).toBe(0);
        expect(result.current.filter.challengeRatingMax).toBe(30);

        // …and the previously crashing predicate runs cleanly.
        const goblin = { index: 'goblin', name: 'Goblin', challenge_rating: 1, size: 'Small', type: 'Humanoid', xp: 50, bookmarked: false };
        expect(() => result.current.showMonster(goblin)).not.toThrow();
        expect(result.current.showMonster(goblin)).toBe(true);
        warn.mockRestore();
    });

    describe('showMonster with 5e monster shape', () => {
        const create5eMonster = (overrides = {}) => ({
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

        it('shows monster when all filters are set to All', () => {
            const { result } = renderHook(() => useMonsterFilter());
            const monster = create5eMonster();
            expect(result.current.showMonster(monster)).toBe(true);
        });

        it('filters by bookmarked status', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('bookmarked', 'Bookmarked');
            });

            const bookmarkedMonster = create5eMonster({ bookmarked: true });
            const unbookmarkedMonster = create5eMonster({ bookmarked: false });

            expect(result.current.showMonster(bookmarkedMonster)).toBe(true);
            expect(result.current.showMonster(unbookmarkedMonster)).toBe(false);
        });

        it('filters by challenge rating range', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('challengeRatingMin', 5);
                result.current.updateFilter('challengeRatingMax', 10);
            });

            const lowCRMonster = create5eMonster({ challenge_rating: 1 });
            const inRangeMonster = create5eMonster({ challenge_rating: 7 });
            const highCRMonster = create5eMonster({ challenge_rating: 15 });

            expect(result.current.showMonster(lowCRMonster)).toBe(false);
            expect(result.current.showMonster(inRangeMonster)).toBe(true);
            expect(result.current.showMonster(highCRMonster)).toBe(false);
        });

        it('filters by fractional challenge rating (string CR like "1/2")', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('challengeRatingMin', 0.25);
                result.current.updateFilter('challengeRatingMax', 1);
            });

            const halfCRMonster = create5eMonster({ challenge_rating: '1/2' });
            const quarterCRMonster = create5eMonster({ challenge_rating: '1/4' });
            const highCRMonster = create5eMonster({ challenge_rating: '7' });

            expect(result.current.showMonster(halfCRMonster)).toBe(true);
            expect(result.current.showMonster(quarterCRMonster)).toBe(true);
            expect(result.current.showMonster(highCRMonster)).toBe(false);
        });

        it('filters by name (case-insensitive)', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('name', 'gob');
            });

            const matchingMonster = create5eMonster({ name: 'Goblin' });
            const nonMatchingMonster = create5eMonster({ name: 'Orc' });

            expect(result.current.showMonster(matchingMonster)).toBe(true);
            expect(result.current.showMonster(nonMatchingMonster)).toBe(false);
        });

        it('filters by size', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('size', 'Medium');
            });

            const smallMonster = create5eMonster({ size: 'Small' });
            const mediumMonster = create5eMonster({ size: 'Medium' });

            expect(result.current.showMonster(smallMonster)).toBe(false);
            expect(result.current.showMonster(mediumMonster)).toBe(true);
        });

        it('filters by type', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('type', 'Humanoid');
            });

            const humanoidMonster = create5eMonster({ type: 'Humanoid' });
            const beastMonster = create5eMonster({ type: 'Beast' });

            expect(result.current.showMonster(humanoidMonster)).toBe(true);
            expect(result.current.showMonster(beastMonster)).toBe(false);
        });

        it('filters by type case-insensitively', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('type', 'humanoid');
            });

            const humanoidMonster = create5eMonster({ type: 'Humanoid' });

            expect(result.current.showMonster(humanoidMonster)).toBe(true);
        });

        it('filters by XP range', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('xpMin', 100);
                result.current.updateFilter('xpMax', 1000);
            });

            const lowXPMonster = create5eMonster({ xp: 50 });
            const inRangeMonster = create5eMonster({ xp: 500 });
            const highXPMonster = create5eMonster({ xp: 5000 });

            expect(result.current.showMonster(lowXPMonster)).toBe(false);
            expect(result.current.showMonster(inRangeMonster)).toBe(true);
            expect(result.current.showMonster(highXPMonster)).toBe(false);
        });
    });

    describe('showMonster with 2024 monster shape', () => {
        const create2024Monster = (overrides = {}) => ({
            index: 'goblin',
            name: 'Goblin',
            challenge_rating: 1,
            environment: 'Underground',
            size: 'Small',
            type: 'Humanoid',
            xp: 50,
            bookmarked: false,
            ...overrides,
        });

        it('shows 2024 monster when all filters are set to All', () => {
            const { result } = renderHook(() => useMonsterFilter({ ruleVersion: '2024' }));
            const monster = create2024Monster();
            expect(result.current.showMonster(monster)).toBe(true);
        });

        it('filters 2024 monster by challenge rating range', () => {
            const { result } = renderHook(() => useMonsterFilter({ ruleVersion: '2024' }));
            act(() => {
                result.current.updateFilter('challengeRatingMin', 5);
                result.current.updateFilter('challengeRatingMax', 10);
            });

            const lowCRMonster = create2024Monster({ challenge_rating: 1 });
            const inRangeMonster = create2024Monster({ challenge_rating: 7 });
            const highCRMonster = create2024Monster({ challenge_rating: 15 });

            expect(result.current.showMonster(lowCRMonster)).toBe(false);
            expect(result.current.showMonster(inRangeMonster)).toBe(true);
            expect(result.current.showMonster(highCRMonster)).toBe(false);
        });

        it('filters 2024 monster by fractional challenge rating', () => {
            const { result } = renderHook(() => useMonsterFilter({ ruleVersion: '2024' }));
            act(() => {
                result.current.updateFilter('challengeRatingMin', 0.25);
                result.current.updateFilter('challengeRatingMax', 2);
            });

            const halfCRMonster = create2024Monster({ challenge_rating: '1/2' });
            const highCRMonster = create2024Monster({ challenge_rating: '5' });

            expect(result.current.showMonster(halfCRMonster)).toBe(true);
            expect(result.current.showMonster(highCRMonster)).toBe(false);
        });

        it('filters 2024 monster by bookmarked status', () => {
            const { result } = renderHook(() => useMonsterFilter({ ruleVersion: '2024' }));
            act(() => {
                result.current.updateFilter('bookmarked', 'Bookmarked');
            });

            const bookmarkedMonster = create2024Monster({ bookmarked: true });
            const unbookmarkedMonster = create2024Monster({ bookmarked: false });

            expect(result.current.showMonster(bookmarkedMonster)).toBe(true);
            expect(result.current.showMonster(unbookmarkedMonster)).toBe(false);
        });
    });

    describe('showMonster with empty string filter values', () => {
        const create5eMonster = (overrides = {}) => ({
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

        it('treats empty string challengeRatingMin as 0', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('challengeRatingMin', '');
            });

            const lowCRMonster = create5eMonster({ challenge_rating: 0.25 });

            expect(result.current.showMonster(lowCRMonster)).toBe(true);
        });

        it('treats empty string challengeRatingMax as 30', () => {
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('challengeRatingMax', '');
            });

            const highCRMonster = create5eMonster({ challenge_rating: 20 });

            expect(result.current.showMonster(highCRMonster)).toBe(true);
        });

        it('treats empty string xpMax as 155000 (the dataset-max default)', () => {
            // Regression (bug-monster-default-xp-cap-hides-cr30): the sentinel
            // used to map '' to 150,000, re-hiding the six 155,000-XP CR-30
            // monsters whenever the XP-max field was cleared.
            const { result } = renderHook(() => useMonsterFilter());
            act(() => {
                result.current.updateFilter('xpMax', '');
            });

            const highXPMonster = create5eMonster({ xp: 75000 });
            const cr30Monster = create5eMonster({ index: 'tarrasque', name: 'Tarrasque', challenge_rating: '30', xp: 155000 });

            expect(result.current.showMonster(highXPMonster)).toBe(true);
            expect(result.current.showMonster(cr30Monster)).toBe(true);
        });
    });

    describe('updateFilter', () => {
        it('updates a single filter property', () => {
            const { result } = renderHook(() => useMonsterFilter());

            act(() => {
                result.current.updateFilter('name', 'goblin');
            });

            expect(result.current.filter.name).toBe('goblin');
        });

        it('preserves other filter properties when updating one', () => {
            const { result } = renderHook(() => useMonsterFilter());

            act(() => {
                result.current.updateFilter('name', 'goblin');
                result.current.updateFilter('size', 'Small');
            });

            expect(result.current.filter.name).toBe('goblin');
            expect(result.current.filter.size).toBe('Small');
            expect(result.current.filter.type).toBe('All');
        });
    });

    it('saves filter to localStorage when it changes', () => {
        const { result } = renderHook(() => useMonsterFilter());

        act(() => {
            result.current.updateFilter('name', 'goblin');
        });

        expect(mockSetLocalStorageItem).toHaveBeenCalled();
    });

    it('setFilter allows complete filter replacement', () => {
        const { result } = renderHook(() => useMonsterFilter());

        act(() => {
            result.current.setFilter({ name: 'dragon', size: 'Large' });
        });

        expect(result.current.filter.name).toBe('dragon');
        expect(result.current.filter.size).toBe('Large');
    });
});
