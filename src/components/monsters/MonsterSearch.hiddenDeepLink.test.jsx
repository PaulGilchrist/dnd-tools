import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Integration coverage for the deep-link "hidden by filters" notice using the
// REAL useMonsterFilter hook (the sibling MonsterSearch.test.jsx fully mocks
// it). Multiple test files per component follow the repo's established
// pattern (EquipmentItem.plan07.test.jsx, useMonsterFilter.bookmarkedFilter
// .test.js).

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
    // Tarrasque-class quirk: 155,000 XP is above the DEFAULT xpMax of 150,000,
    // so even an all-defaults filter hides it from the list.
    { index: 'tarrasque', name: 'Tarrasque', challenge_rating: '30', xp: 155000 },
];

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

    it('shows a notice when a persisted filter excludes the ?index= target', () => {
        localStorageModule.__getMockStore().monsterFilter = {
            bookmarked: 'All',
            challengeRatingMin: 0,
            challengeRatingMax: 2,
            name: '',
            size: 'All',
            type: 'All',
            xpMin: 0,
            xpMax: 150000,
        };

        renderWithIndex('adult-red-dragon');
        const notice = screen.getByTestId('deep-link-hidden-notice');
        expect(notice).toHaveTextContent('Adult Red Dragon');
        // The target is NOT rendered while hidden — the notice replaces the
        // former silent no-op
        expect(screen.queryByTestId('monster-adult-red-dragon')).not.toBeInTheDocument();
    });

    it('renders no notice and still expands+scrolls when the target passes the filter', async () => {
        renderWithIndex('adult-red-dragon');

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(screen.getByTestId('monster-adult-red-dragon')).toBeInTheDocument();
        expect(screen.getByTestId('shown-card')).toHaveTextContent('adult-red-dragon');
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('adult-red-dragon'));
    });

    it('renders no notice when the target index is absent or unknown', () => {
        renderWithIndex('nonexistent');
        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();

        render(
            <MemoryRouter initialEntries={['/monsters/search']}>
                <MonsterSearch />
            </MemoryRouter>
        );
        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
    });

    it('reveal resets the filter, shows+expands the target, scrolls, and persists the reset (user-initiated)', async () => {
        localStorageModule.__getMockStore().monsterFilter = {
            bookmarked: 'All',
            challengeRatingMin: 0,
            challengeRatingMax: 2,
            name: '',
            size: 'All',
            type: 'All',
            xpMin: 0,
            xpMax: 150000,
        };

        renderWithIndex('adult-red-dragon');
        expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();

        // Let the mount-time deep-link scroll no-op land, then clear so the
        // post-reveal assertion isolates the reveal-triggered scroll.
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
        scrollIntoView.mockClear();

        fireEvent.click(screen.getByTestId('deep-link-reveal'));

        // Notice gone: the target now passes the reset filter and renders,
        // expanded (shownCard still carries the deep-link index)
        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(screen.getByTestId('monster-adult-red-dragon')).toBeInTheDocument();
        expect(screen.getByTestId('shown-card')).toHaveTextContent('adult-red-dragon');
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('adult-red-dragon'));
        // The user-initiated reset is what gets persisted — filters were NOT
        // silently rewritten on load
        expect(localStorageModule.__getMockStore().monsterFilter).toEqual(
            expect.objectContaining({ challengeRatingMax: 30, xpMax: 150000 })
        );
    });

    it('reveal widens the XP cap for targets above the default 150,000 XP ceiling', async () => {
        // No persisted filter: the DEFAULT xpMax (150,000) still hides
        // Tarrasque (155,000 XP) — the notice must appear, and a plain reset
        // would not uncover it, so the reveal widens xpMax to include it.
        renderWithIndex('tarrasque');
        expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
        expect(screen.queryByTestId('monster-tarrasque')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTestId('deep-link-reveal'));

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(screen.getByTestId('monster-tarrasque')).toBeInTheDocument();
        expect(localStorageModule.__getMockStore().monsterFilter).toEqual(
            expect.objectContaining({ xpMax: 155000 })
        );
    });

    it('suppresses the empty state while the notice shows — the zero-match filter also hides the target', () => {
        // The name filter both hides the target and matches nothing: the notice
        // must be the ONLY reset affordance (pre-fix, EmptyFilterState rendered
        // alongside it — two competing resets for the same situation).
        localStorageModule.__getMockStore().monsterFilter = {
            bookmarked: 'All',
            challengeRatingMin: 0,
            challengeRatingMax: 30,
            name: 'zzz-no-match',
            size: 'All',
            type: 'All',
            xpMin: 0,
            xpMax: 150000,
        };

        renderWithIndex('adult-red-dragon');

        expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
        expect(screen.queryByText('No monsters match your filters')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
    });

    it('renders the empty state for a zero-match filter with no deep-link target (suppression is notice-conditional)', () => {
        localStorageModule.__getMockStore().monsterFilter = {
            bookmarked: 'All',
            challengeRatingMin: 0,
            challengeRatingMax: 30,
            name: 'zzz-no-match',
            size: 'All',
            type: 'All',
            xpMin: 0,
            xpMax: 150000,
        };

        render(
            <MemoryRouter initialEntries={['/monsters/search']}>
                <MonsterSearch />
            </MemoryRouter>
        );

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(screen.getByText('No monsters match your filters')).toBeInTheDocument();
    });
});