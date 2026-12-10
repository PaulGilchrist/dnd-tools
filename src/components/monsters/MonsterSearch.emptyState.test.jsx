import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Genuine-zero-match empty state (2026-12-10 empty-state-parity backlog):
// the monsters lane previously rendered a SILENT empty list. Uses the REAL
// useMonsterFilter hook + an in-memory localStorage store (the
// MonsterSearch.hiddenDeepLink.test.jsx pattern) so the Reset button's
// persistence is asserted end-to-end against the persisted value.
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
        // flows through — playbook recipe. Mirrors the real implementation:
        // array passthrough, wrong-type -> [].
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

describe('MonsterSearch — genuine-zero-match empty state', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
    });

    it('renders the shared empty state (message + Reset) when a filter excludes everything', () => {
        localStorageModule.__getMockStore().monsterFilter = {
            ...MONSTER_DEFAULT_FILTER,
            name: 'zzz-no-match',
        };

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
        expect(screen.queryByTestId('monster-goblin')).not.toBeInTheDocument();
    });

    it('Reset restores the defaults, re-renders the list, and persists the reset', () => {
        localStorageModule.__getMockStore().monsterFilter = {
            ...MONSTER_DEFAULT_FILTER,
            name: 'zzz-no-match',
        };

        renderLane();
        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

        // The list re-renders fully and the empty state is gone
        expect(screen.getByTestId('monster-goblin')).toBeInTheDocument();
        expect(screen.getByTestId('monster-orc')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        // The persisted filter key holds the canonical defaults (the hook's
        // change effect wrote it — verified against the store, not the UI)
        expect(localStorageModule.__getMockStore().monsterFilter).toEqual(MONSTER_DEFAULT_FILTER);
    });

    it('renders no empty state when a filter matches items', () => {
        localStorageModule.__getMockStore().monsterFilter = {
            ...MONSTER_DEFAULT_FILTER,
            name: 'gob',
        };

        renderLane();

        expect(screen.getByTestId('monster-goblin')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
});