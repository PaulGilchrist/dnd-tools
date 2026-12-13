// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// In-form Reset control (2026-12-13 QA backlog): the monsters lane renders
// the shared FilterResetControl as a child of Monster2024FilterForm, gated
// on NON-DEFAULT filter + results-present. Mock setup mirrors
// MonsterSearch.emptyState.test.jsx (store-backed localStorage, children-
// passing form mock) so the click flow asserts the lane's REAL resetFilters
// closure + the hook's change-effect persistence end-to-end.
const useMonstersState = { data: [], loading: false };

vi.mock('../../data/dataServiceHooks', () => ({
    useMonsters: vi.fn(() => useMonstersState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides
// (MonsterSearch.emptyState.test.jsx recipe): the REAL sanitizeFilter/keys
// flow through; the reset's persistence is asserted against the store.
vi.mock('../../utils/localStorage', async (importOriginal) => {
    const actual = await importOriginal();
    const store = {};
    function resetStore() { Object.keys(store).forEach((k) => delete store[k]); }
    const getLocalStorageItem = vi.fn((key) => store[key] ?? null);
    return {
        ...actual,
        getLocalStorageItem,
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
    default: vi.fn(({ monsters }) => (
        <div data-testid="monster-list">
            {monsters.map((monster) => (
                <span key={monster.index} data-testid={`monster-${monster.index}`} />
            ))}
        </div>
    )),
}));

vi.mock('./Loading', () => ({
    default: vi.fn(() => <div data-testid="loading">Loading...</div>),
}));

const localStorageModule = await import('../../utils/localStorage');

import MonsterSearch from './MonsterSearch';
import { MONSTER_DEFAULT_FILTER } from '../../hooks/useMonsterFilter';

const mockMonsters = [
    { index: 'goblin', name: 'Goblin', challenge_rating: '1/4', xp: 50 },
    { index: 'orc', name: 'Orc', challenge_rating: '1/2', xp: 100 },
];

const renderLane = () =>
    render(
        <MemoryRouter initialEntries={['/monsters/search']}>
            <MonsterSearch />
        </MemoryRouter>
    );

const seedFilter = (overrides) => {
    localStorageModule.__getMockStore().monsterFilter = { ...MONSTER_DEFAULT_FILTER, ...overrides };
};

describe('MonsterSearch — in-form Reset control (FilterResetControl)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
    });

    it('renders no control at defaults — the default state gains zero noise', () => {
        renderLane();

        expect(screen.getByTestId('monster-goblin')).toBeInTheDocument();
        expect(screen.getByTestId('monster-orc')).toBeInTheDocument();
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders the control INSIDE the filter form when the filter is non-default and matches results', () => {
        seedFilter({ name: 'gob' });

        renderLane();

        const control = screen.getByTestId('filter-reset-control');
        expect(control).toBeInTheDocument();
        // Inside the lane's filter form (the children-passing form mock).
        expect(control.closest('[data-testid="filter-form"]')).not.toBeNull();
    });

    it('clicking resets the filter to defaults, restores the full roster, and persists via the hook\'s change effect', () => {
        seedFilter({ name: 'gob' });

        renderLane();
        expect(screen.queryByTestId('monster-orc')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTestId('filter-reset-control'));

        // The full roster re-renders and the persisted key converges to the
        // canonical defaults (the hook's change-save effect wrote it).
        expect(screen.getByTestId('monster-goblin')).toBeInTheDocument();
        expect(screen.getByTestId('monster-orc')).toBeInTheDocument();
        expect(localStorageModule.__getMockStore().monsterFilter).toEqual(MONSTER_DEFAULT_FILTER);
        // The control disappears again at defaults.
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders no control on a zero-match — the EmptyFilterState Reset is the sole affordance', () => {
        seedFilter({ name: 'zzz-no-match' });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
    });
});