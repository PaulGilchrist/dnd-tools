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

// Inverted numeric ranges (2026-12-11 backlog — monster inverted-range hint
// parity with the spells lane's 3e9d9cb inverted-level-range hint): an
// inverted CR (min > max) or XP range passes through the UI handlers
// UNCLAMPED by design (Monster2024FilterControls stores '' for cleared
// inputs and never compares min to max), so the lane renders 0 cards + the
// shared EmptyFilterState — now WITH an explanatory hint carrying the
// filter's own numbers. Challenge rating takes precedence when BOTH ranges
// are inverted (exactly one hint line). The '' cleared-numeric sentinel
// survives sanitizeFilter and carries no speakable numbers — the
// Number.isFinite guard skips it (mirroring Spells.jsx): without the guard
// a numeric min > '' coerces TRUE and would interpolate an empty maximum.
describe('MonsterSearch — inverted-range empty-state hint', () => {
    const crHint = (min, max) => `Your minimum challenge rating (${min}) is higher than your maximum challenge rating (${max}).`;
    const xpHint = (min, max) => `Your minimum XP (${min}) is higher than your maximum XP (${max}).`;
    const seedMonsterFilter = (overrides) => {
        localStorageModule.__getMockStore().monsterFilter = { ...MONSTER_DEFAULT_FILTER, ...overrides };
    };
    // getNodeText matches only direct text-node children, so the hint regex
    // hits the .state-text hint lines and never the parent role=status div.
    const noHint = () => expect(screen.queryByText(/is higher than your maximum/)).not.toBeInTheDocument();

    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
    });

    it('renders the inversion hint with the empty state for an inverted CR range; Reset still works and persists the defaults', () => {
        seedMonsterFilter({ challengeRatingMin: 20, challengeRatingMax: 5 });

        renderLane();

        // 0 cards + the shared empty state ...
        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        expect(screen.queryByTestId('monster-goblin')).not.toBeInTheDocument();
        expect(screen.queryByTestId('monster-orc')).not.toBeInTheDocument();
        // ... WITH the explanatory hint carrying the filter's own numbers.
        expect(screen.getByText(crHint(20, 5))).toBeInTheDocument();

        // The Reset affordance survives alongside the hint, clears the list,
        // and the hook's change effect converges the persisted key to the
        // canonical defaults (asserted against the store, not the UI).
        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
        expect(screen.getByTestId('monster-goblin')).toBeInTheDocument();
        expect(screen.getByTestId('monster-orc')).toBeInTheDocument();
        noHint();
        expect(localStorageModule.__getMockStore().monsterFilter).toEqual(MONSTER_DEFAULT_FILTER);
    });

    it('renders the XP-equivalent hint for an inverted XP range', () => {
        seedMonsterFilter({ xpMin: 200000, xpMax: 5000 });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        expect(screen.queryByTestId('monster-goblin')).not.toBeInTheDocument();
        expect(screen.getByText(xpHint(200000, 5000))).toBeInTheDocument();
        // The CR range is valid here — only the XP hint renders.
        expect(screen.queryByText(/Your minimum challenge rating/)).not.toBeInTheDocument();
    });

    it('the cleared-numeric sentinel on the CR bounds produces NO hint — the generic empty state still renders', () => {
        // 20 > '' coerces TRUE without the guard: this seed is the exact
        // empty-interpolation regression the Number.isFinite guard blocks.
        seedMonsterFilter({ challengeRatingMin: 20, challengeRatingMax: '' });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        expect(screen.queryByTestId('monster-goblin')).not.toBeInTheDocument();
        noHint();
    });

    it('the cleared-numeric sentinel on the XP bounds produces NO hint', () => {
        seedMonsterFilter({ xpMin: 200000, xpMax: '' });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        noHint();
    });

    it('shows no hint for a valid-range zero match (CR 25-30 excludes every mock)', () => {
        seedMonsterFilter({ challengeRatingMin: 25 });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        noHint();
    });

    it('treats equal CR bounds as NOT inverted (min == max zero match renders no hint)', () => {
        seedMonsterFilter({ challengeRatingMin: 5, challengeRatingMax: 5 });

        renderLane();

        // Goblin (CR 1/4) and Orc (CR 1/2) are both below 5 — empty state,
        // but the bounds are equal, so NO hint line appears.
        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        noHint();
    });

    it('when BOTH ranges are inverted, exactly ONE hint line renders — CR takes precedence', () => {
        seedMonsterFilter({
            challengeRatingMin: 20,
            challengeRatingMax: 5,
            xpMin: 200000,
            xpMax: 5000,
        });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        const hints = screen.queryAllByText(/is higher than your maximum/);
        expect(hints).toHaveLength(1);
        expect(hints[0]).toHaveTextContent(crHint(20, 5));
        expect(screen.queryByText(/Your minimum XP/)).not.toBeInTheDocument();
    });
});