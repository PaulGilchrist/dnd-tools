import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Feats from './Feats';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Genuine-zero-match empty state (bug-feats-lane-silent-empty-state): the 2024
// feats lane previously rendered a SILENT empty list — no message, no Reset.
// Mock setup mirrors EquipmentItems.emptyState.test.jsx (closest sibling: same
// explicit write-through persistence) and Feats.test.jsx (useVersionedData /
// dataServiceCore / card mocks). The in-memory store routes through the mocked
// storage functions, so the Reset button's write-through is asserted against
// the PERSISTED value — setFilter alone would NOT suffice here (the mount-time
// seed effect only writes when nothing is saved yet).
const useVersionedDataState = { data: [], loading: false };

// importOriginal + spread: useVersionGatedDeepLinkTarget also imports
// getVersionedDataConfig from this module — a full replacement would leave
// that export undefined ("no export defined" crash).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
    const actual = await importOriginal();
    return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

// The sibling-version lookup in useVersionGatedDeepLinkTarget goes through
// the shared data cache; default resolves to [] (target found in neither
// version) so these tests stay inert for deep-link concerns.
vi.mock('../../data/dataServiceCore', () => ({
    fetchAndCache: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides: the REAL sanitizeFilter / keys /
    // getVersionedStorageKey flow through (RuleVersionProvider reads/writes
    // ruleVersion through the mocked string helpers below); only the storage
    // functions are replaced.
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
        getLocalStorageList: vi.fn((key) => {
            const value = getLocalStorageItem(key);
            return Array.isArray(value) ? value : [];
        }),
        setLocalStorageItem: vi.fn((key, value) => { store[key] = value; }),
        removeLocalStorageItem: vi.fn((key) => { delete store[key]; }),
        getLocalStorageString: vi.fn((key) => store[key]?.toString() ?? null),
        setLocalStorageString: vi.fn((key, value) => { store[key] = value; }),
        __resetStore: resetStore,
        __getMockStore: () => store,
    };
});

vi.mock('../2024/feats/Feat2024Filter', () => ({
    default: vi.fn(() => <div data-testid="feats-filter-form" />),
}));

vi.mock('../2024/feats/Feat2024', () => ({
    default: vi.fn(({ feat }) => (
        <div data-testid={`feat2024-${feat?.name}`}>
            <span>{feat?.name}</span>
        </div>
    )),
}));

vi.mock('./Feat', () => ({
    default: vi.fn(({ feat }) => (
        <div id={feat?.index} className="card" data-testid={`feat-${feat?.index}`}>
            <span>{feat?.name}</span>
        </div>
    )),
}));

const localStorageModule = await import('../../utils/localStorage');

const mockFeats2024 = [
    { name: 'Actor', type: 'General Feat' },
    { name: 'Alert', type: 'General Feat' },
];
const mockFeats5e = [
    { index: 'alert', name: 'Alert' },
    { index: 'great-weapon-master', name: 'Great Weapon Master' },
];

// Mirrors Feats.jsx's module-private DEFAULT_FEAT_FILTER.
const DEFAULT_FEAT_FILTER = { name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };

const wrap = (ui) => (
    <RuleVersionProvider>
        <MemoryRouter>{ui}</MemoryRouter>
    </RuleVersionProvider>
);

const count2024Cards = () => document.querySelectorAll('[data-testid^="feat2024-"]').length;

describe('Feats — genuine-zero-match empty state (2024)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useVersionedDataState.data = mockFeats2024;
        useVersionedDataState.loading = false;
        localStorageModule.__getMockStore().ruleVersion = '2024';
    });

    it('renders the shared empty state (message + Reset) when the name filter excludes everything', () => {
        // The repro value: a typed name that matches no feat.
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'zzzq' };

        render(wrap(<Feats />));

        expect(screen.getByRole('status')).toHaveTextContent('No feats match your filters');
        expect(screen.getByRole('status')).toHaveTextContent('Try broadening your search or resetting the filters.');
        expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
        expect(count2024Cards()).toBe(0);
    });

    it('Reset restores the defaults, re-renders the list, and PERSISTS the reset (write-through)', () => {
        // The real-world stale value from the bug report: a persisted
        // name:"All" is not a wildcard — no 2024 feat name contains "all".
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'All' };

        render(wrap(<Feats />));
        expect(screen.getByRole('status')).toHaveTextContent('No feats match your filters');

        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

        // The list re-renders fully and the empty state is gone.
        expect(count2024Cards()).toBe(2);
        expect(screen.getByTestId('feat2024-Actor')).toBeInTheDocument();
        expect(screen.getByTestId('feat2024-Alert')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        // This lane persists through the filter form's write-through handler
        // (the mount-time seed effect only writes when nothing is saved) —
        // the reset must land in the store, or a reload resurrects the
        // zero-match filter. A setFilter-only reset fails HERE.
        expect(localStorageModule.__getMockStore().featFilter2024).toEqual(DEFAULT_FEAT_FILTER);
    });

    it('renders no empty state when the filter matches items', () => {
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'Act' };

        render(wrap(<Feats />));

        expect(screen.getByTestId('feat2024-Actor')).toBeInTheDocument();
        expect(screen.queryByTestId('feat2024-Alert')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('a failed fetch (data null) does NOT show the filter-empty state', () => {
        // The lane has no error state of its own; a failed fetch must keep
        // the pre-existing silent UI rather than blame the filters
        // (EmptyFilterState contract: loaded data with zero matches only).
        useVersionedDataState.data = null;

        render(wrap(<Feats />));

        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.queryByText(/No feats match your filters/)).not.toBeInTheDocument();
    });

    it('renders no empty state while loading', () => {
        useVersionedDataState.loading = true;

        render(wrap(<Feats />));

        expect(screen.getByText('Loading feats...')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('renders no empty state under 5e — the feats filter UI (and its empty state) is 2024-only', () => {
        localStorageModule.__getMockStore().ruleVersion = '5e';
        useVersionedDataState.data = mockFeats5e;

        render(wrap(<Feats />));

        expect(screen.getByTestId('feat-alert')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
});