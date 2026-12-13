// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Integration coverage for the deep-link "hidden by filters" notice using the
// REAL useMonsterFilter hook (the sibling MonsterSearch.test.jsx fully mocks
// it). The hook's own guards are unit-tested in
// src/hooks/useHiddenDeepLinkTarget.test.js, the notice's markup in
// src/components/common/DeepLinkHiddenNotice.test.jsx, the default XP cap
// against the real dataset in useMonsterFilter.defaultXpCap.test.js, and the
// Reveal URL-param stripping in MonsterSearch.shareUrl.test.jsx — this file
// covers only the component-level wiring between them.

const useMonstersState = { data: [], loading: false };

vi.mock('../../data/dataServiceHooks', () => ({
    useMonsters: vi.fn(() => useMonstersState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys flow through so hand-mirrored copies can't go
// stale; only the storage functions are replaced, routing to the mock store.
vi.mock('../../utils/localStorage', async (importOriginal) => {
    const actual = await importOriginal();
    const store = {};
    function resetStore() { Object.keys(store).forEach((k) => delete store[k]); }
    const getLocalStorageItem = vi.fn((key) => store[key] ?? null);
    return {
        ...actual,
        getLocalStorageItem,
        // Delegates to the SAME mocked getLocalStorageItem so store seeding
        // (and mockReturnValueOnce overrides) flow through — playbook recipe.
        // Mirrors the real implementation: array passthrough, wrong-type -> []
        getLocalStorageList: (key) => {
            const value = getLocalStorageItem(key);
            return Array.isArray(value) ? value : [];
        },
        setLocalStorageItem: vi.fn((key, value) => { store[key] = value; }),
        __resetStore: resetStore,
        __getMockStore: () => store,
    };
});

vi.mock('../../hooks/useMonsterBookmarks', () => ({
    useMonsterBookmarks: vi.fn(() => ({
        updateMonstersWithBookmarks: vi.fn((monsters) => monsters || []),
        handleBookmarkChange: vi.fn(),
    })),
}));

vi.mock('../2024/monsters/Monster2024FilterForm', () => ({
    default: vi.fn(({ children }) => <div data-testid="filter-form">{children}</div>),
}));

vi.mock('../2024/monsters/Monster2024FilterControls', () => ({
    default: vi.fn(() => <div data-testid="filter-controls">Filter Controls</div>),
}));

vi.mock('../2024/monsters/Monster2024List', () => ({
    default: vi.fn(({ monsters, shownCard }) => (
        <div data-testid="monster-list">
            {monsters.map((monster) => (
                <span key={monster.index} data-testid={`monster-${monster.index}`} />
            ))}
            <span data-testid="shown-card">{shownCard || 'none'}</span>
        </div>
    )),
}));

vi.mock('./Loading', () => ({
    default: vi.fn(() => <div data-testid="loading">Loading...</div>),
}));

const localStorageModule = await import('../../utils/localStorage');
const { scrollIntoView } = await import('../../data/utils');

import MonsterSearch from './MonsterSearch';

const mockMonsters = [
    { index: 'goblin', name: 'Goblin', challenge_rating: '1/4', xp: 50 },
    { index: 'adult-red-dragon', name: 'Adult Red Dragon', challenge_rating: '17', xp: 18000 },
    // Tarrasque-class quirk: 155,000 XP is the consolidated dataset's max AND
    // equals MONSTER_DEFAULT_FILTER.xpMax (bug-monster-default-xp-cap-hides-
    // cr30) — the boundary target that must render under pure defaults.
    { index: 'tarrasque', name: 'Tarrasque', challenge_rating: '30', xp: 155000 },
    // Hypothetical future-data target ABOVE the default cap: keeps the
    // reveal-widening path (guaranteed-uncover reset) exercised.
    { index: 'mega-titan', name: 'Mega Titan', challenge_rating: '30', xp: 200000 },
];

// A persisted filter that hides the Adult Red Dragon (CR 17 > max 2).
const narrowFilter = {
    bookmarked: 'All',
    challengeRatingMin: 0,
    challengeRatingMax: 2,
    name: '',
    size: 'All',
    type: 'All',
    xpMin: 0,
    xpMax: 150000,
};

const renderWithIndex = (index) =>
    render(
        <MemoryRouter initialEntries={[`/monsters/search?index=${index}`]}>
            <MonsterSearch />
        </MemoryRouter>
    );

describe('MonsterSearch — deep-link hidden by filters notice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
    });

    it('shows a notice naming the target when a persisted filter excludes the ?index= target', () => {
        localStorageModule.__getMockStore().monsterFilter = { ...narrowFilter };

        renderWithIndex('adult-red-dragon');
        const notice = screen.getByTestId('deep-link-hidden-notice');
        expect(notice).toHaveTextContent('Adult Red Dragon');
        // The target is NOT rendered while hidden — the notice replaces the
        // former silent no-op
        expect(screen.queryByTestId('monster-adult-red-dragon')).not.toBeInTheDocument();
    });

    it('renders no notice for a target that passes the active filter (boundary: dataset-max XP = default cap)', () => {
        // No persisted filter: Tarrasque's 155,000 XP equals the default
        // xpMax, so a cold deep link renders it with no notice (the exact
        // bug-monster-default-xp-cap-hides-cr30 shape at the boundary).
        renderWithIndex('tarrasque');

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(screen.getByTestId('monster-tarrasque')).toBeInTheDocument();
    });

    describe('Reveal (user-initiated reset)', () => {
        const revealCases = [
            {
                label: 'resets a persisted narrow filter to the canonical defaults',
                target: 'adult-red-dragon',
                persistedFilter: narrowFilter,
                // Defaults win: CR max 30, XP cap back to the dataset max.
                expectedMax: { challengeRatingMax: 30, xpMax: 155000 },
            },
            {
                label: 'widens the XP cap past the default ceiling for an above-cap target',
                target: 'mega-titan',
                persistedFilter: null,
                // A plain defaults reset would NOT uncover a 200,000-XP
                // target — the reveal widens xpMax to include it.
                expectedMax: { challengeRatingMax: 30, xpMax: 200000 },
            },
        ];

        revealCases.forEach(({ label, target, persistedFilter, expectedMax }) => {
            it(`reveal ${label}, uncovers the target, and persists the reset`, async () => {
                if (persistedFilter) {
                    localStorageModule.__getMockStore().monsterFilter = { ...persistedFilter };
                }
                renderWithIndex(target);

                expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
                expect(screen.queryByTestId(`monster-${target}`)).not.toBeInTheDocument();
                if (persistedFilter) {
                    // Filters are never silently rewritten on load — the
                    // persisted value stands until the user clicks Reveal.
                    expect(localStorageModule.__getMockStore().monsterFilter).toEqual(persistedFilter);
                }

                // Let the mount-time deep-link scroll land, then clear so the
                // post-reveal assertion isolates the reveal-triggered scroll.
                await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
                scrollIntoView.mockClear();

                fireEvent.click(screen.getByTestId('deep-link-reveal'));

                // Notice gone: the target now passes the reset filter and
                // renders, expanded (shownCard still carries the deep-link
                // index) and scrolled into view.
                expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
                expect(screen.getByTestId(`monster-${target}`)).toBeInTheDocument();
                expect(screen.getByTestId('shown-card')).toHaveTextContent(target);
                await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith(target));
                // The user-initiated reset is what gets persisted.
                expect(localStorageModule.__getMockStore().monsterFilter).toEqual(
                    expect.objectContaining(expectedMax)
                );
            });
        });
    });

    it('suppresses the empty state while the notice shows — the zero-match filter also hides the target', () => {
        // The name filter both hides the target and matches nothing: the
        // notice must be the ONLY reset affordance (pre-fix, EmptyFilterState
        // rendered alongside it — two competing resets for the same
        // situation).
        localStorageModule.__getMockStore().monsterFilter = {
            ...narrowFilter,
            challengeRatingMax: 30,
            name: 'zzz-no-match',
        };

        renderWithIndex('adult-red-dragon');

        expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
        expect(screen.queryByText('No monsters match your filters')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
    });
});