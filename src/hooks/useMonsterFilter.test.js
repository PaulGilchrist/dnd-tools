// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Core hook contract: default filter shape, load precedence from storage
// (sanitization, legacy normalization, the 'monsterFilter' key), the
// updateFilter/setFilter state API, persistence, and showMonster's generic
// filter branches (CR range, fractional CR strings, name, type, XP range)
// plus the '' cleared-input sentinels.
//
// Do NOT duplicate sibling coverage:
//   - bookmarked option values ('All'/'true'/'false' through showMonster and
//     the 'All' default-visible path): useMonsterFilter.bookmarkedFilter.test.js
//   - size matching (case, compound "Medium or Small", 'All'): useMonsterFilter.sizeFilter.test.js
//   - default XP cap vs the CR-30 slice + monsters.json drift lock: useMonsterFilter.defaultXpCap.test.js
//   - mount-time URL-param precedence: MonsterSearch.shareUrl.test.jsx (component level)
//   - Back/Forward re-apply: useUrlFilterReapply.test.jsx
//
// showMonster never reads the shape-distinguishing keys (5e `environments` vs
// 2024 `environment`), so the predicate is shape-agnostic — one monster shape
// suffices for every branch tested here.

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

    it('loads the persisted filter from the "monsterFilter" key, normalizing the legacy bookmarked value', () => {
        // Key-aware mock: a wrong storage key would miss the saved value and
        // fall through to defaults, failing the assertions below.
        mockGetLocalStorageItem.mockImplementationOnce((key) =>
            key === 'monsterFilter' ? { bookmarked: 'Bookmarked', name: 'goblin' } : null
        );
        const { result } = renderHook(() => useMonsterFilter());
        // The legacy 'Bookmarked' value loads normalized to 'true' (same
        // Bookmarked Only meaning, and the value the bookmarked <select>
        // can actually display); other saved fields load unchanged.
        expect(result.current.filter).toMatchObject({ bookmarked: 'true', name: 'goblin' });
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
        const humanoid = createMonster();
        const beast = createMonster({ index: 'b', name: 'B', type: 'Beast' });
        expect(result.current.showMonster(humanoid)).toBe(true);
        expect(result.current.showMonster(beast)).toBe(false);
    });

    it('uses initialFilter when no saved filter exists', () => {
        const { result } = renderHook(() => useMonsterFilter({ initialFilter: { name: 'orc' } }));
        expect(result.current.filter.name).toBe('orc');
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
        expect(() => result.current.showMonster(createMonster())).not.toThrow();
        expect(result.current.showMonster(createMonster())).toBe(true);
        warn.mockRestore();
    });

    it('filters by bookmarked status via the legacy "Bookmarked" value', () => {
        // The value vocabulary ('All'/'true'/'false') is pinned by
        // useMonsterFilter.bookmarkedFilter.test.js; this covers the legacy
        // pre-refactor literal still flowing through updateFilter.
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('bookmarked', 'Bookmarked');
        });

        expect(result.current.showMonster(createMonster({ bookmarked: true }))).toBe(true);
        expect(result.current.showMonster(createMonster({ bookmarked: false }))).toBe(false);
    });

    it('filters by challenge rating range', () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('challengeRatingMin', 5);
            result.current.updateFilter('challengeRatingMax', 10);
        });

        expect(result.current.showMonster(createMonster({ challenge_rating: 1 }))).toBe(false);
        expect(result.current.showMonster(createMonster({ challenge_rating: 7 }))).toBe(true);
        expect(result.current.showMonster(createMonster({ challenge_rating: 15 }))).toBe(false);
    });

    it('filters by fractional challenge rating (string CR like "1/2")', () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('challengeRatingMin', 0.25);
            result.current.updateFilter('challengeRatingMax', 1);
        });

        expect(result.current.showMonster(createMonster({ challenge_rating: '1/2' }))).toBe(true);
        expect(result.current.showMonster(createMonster({ challenge_rating: '1/4' }))).toBe(true);
        expect(result.current.showMonster(createMonster({ challenge_rating: '7' }))).toBe(false);
    });

    it('filters by name case-insensitively', () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('name', 'gob');
        });

        expect(result.current.showMonster(createMonster({ name: 'Goblin' }))).toBe(true);
        expect(result.current.showMonster(createMonster({ name: 'Orc' }))).toBe(false);
    });

    it('filters by type case-insensitively', () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('type', 'humanoid');
        });

        expect(result.current.showMonster(createMonster({ type: 'Humanoid' }))).toBe(true);
        expect(result.current.showMonster(createMonster({ type: 'Beast' }))).toBe(false);
    });

    // Regression (F9 follow-on, 🔴 #4 run1#44 — same class as the fixed
    // MonsterCard type-less crash): showMonster filters the FULL monster
    // list, so `monster.type.toLowerCase()` used to throw a TypeError out
    // of the filter pass whenever a type filter was active and a
    // type-less monster was in the list. Defensive hardening: type-less
    // never matches an active type filter (excluded without throwing)
    // while staying visible when the filter is 'All'.
    it('excludes a type-less monster from an active type filter without throwing', () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('type', 'humanoid');
        });

        const missingType = createMonster();
        delete missingType.type;
        const nullType = createMonster({ type: null });

        expect(() => result.current.showMonster(missingType)).not.toThrow();
        expect(result.current.showMonster(missingType)).toBe(false);
        expect(() => result.current.showMonster(nullType)).not.toThrow();
        expect(result.current.showMonster(nullType)).toBe(false);

        // Type-carrying monsters keep their exact matching behavior
        expect(result.current.showMonster(createMonster({ type: 'Humanoid' }))).toBe(true);
        expect(result.current.showMonster(createMonster({ type: 'Beast' }))).toBe(false);

        // With the type filter inactive, type-less monsters stay visible
        act(() => {
            result.current.updateFilter('type', 'All');
        });
        expect(result.current.showMonster(missingType)).toBe(true);
        expect(result.current.showMonster(nullType)).toBe(true);
    });

    it('filters by XP range', () => {
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('xpMin', 100);
            result.current.updateFilter('xpMax', 1000);
        });

        expect(result.current.showMonster(createMonster({ xp: 50 }))).toBe(false);
        expect(result.current.showMonster(createMonster({ xp: 500 }))).toBe(true);
        expect(result.current.showMonster(createMonster({ xp: 5000 }))).toBe(false);
    });

    it('treats cleared challenge-rating inputs as the full range', () => {
        // The '' cleared-input sentinel: without the max sentinel every
        // monster above CR 0 would be hidden (`cr > ''` coerces to cr > 0).
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('challengeRatingMin', '');
            result.current.updateFilter('challengeRatingMax', '');
        });

        expect(result.current.showMonster(createMonster({ challenge_rating: 0.25 }))).toBe(true);
        expect(result.current.showMonster(createMonster({ challenge_rating: 20 }))).toBe(true);
    });

    it('treats a cleared xpMax as 155000 (the dataset-max default)', () => {
        // Regression (bug-monster-default-xp-cap-hides-cr30): the sentinel
        // used to map '' to 150,000, re-hiding the six 155,000-XP CR-30
        // monsters whenever the XP-max field was cleared.
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('xpMax', '');
        });

        expect(result.current.showMonster(createMonster({ xp: 75000 }))).toBe(true);
        expect(
            result.current.showMonster(
                createMonster({ index: 'tarrasque', name: 'Tarrasque', challenge_rating: '30', xp: 155000 })
            )
        ).toBe(true);
    });

    it('updateFilter changes one property and preserves the rest', () => {
        const { result } = renderHook(() => useMonsterFilter());

        act(() => {
            result.current.updateFilter('name', 'goblin');
            result.current.updateFilter('size', 'Small');
        });

        expect(result.current.filter.name).toBe('goblin');
        expect(result.current.filter.size).toBe('Small');
        expect(result.current.filter.type).toBe('All');
    });

    it('persists the updated filter to the "monsterFilter" storage key', () => {
        const { result } = renderHook(() => useMonsterFilter());

        act(() => {
            result.current.updateFilter('name', 'goblin');
        });

        expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'monsterFilter',
            expect.objectContaining({ name: 'goblin' })
        );
    });

    it('setFilter replaces the filter wholesale', () => {
        // Call sites (reset, deep-link, Back/Forward re-apply) rely on
        // replace — not merge — semantics: keys absent from the new value
        // must not survive from the previous filter.
        const { result } = renderHook(() => useMonsterFilter());

        act(() => {
            result.current.setFilter({ name: 'dragon', size: 'Large' });
        });

        expect(result.current.filter).toEqual({ name: 'dragon', size: 'Large' });
    });
});