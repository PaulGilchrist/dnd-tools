// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Feats from './Feats';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Genuine-zero-match empty state (bug-feats-lane-silent-empty-state): the 2024
// feats lane previously rendered a SILENT empty list — no message, no Reset.
// Scope of this file: the empty state's positive path (zero match renders it)
// and its recovery path (Reset restores, re-renders, and PERSISTS). Neighbouring
// guards live in sibling files and are NOT re-tested here: loading message
// (Feats.test.jsx), fetch-failure error state (Feats.dataError.test.jsx),
// 5e passthrough rendering (Feats.test.jsx), hidden-deep-link suppression
// (Feats.hiddenDeepLink.test.jsx), the EmptyFilterState component itself
// (common/EmptyFilterState.test.jsx).
//
// Mock setup mirrors EquipmentItems.emptyState.test.jsx (closest sibling: same
// explicit write-through persistence). The in-memory store routes through the
// mocked storage functions, so the Reset button's write-through is asserted
// against the PERSISTED value — the write-through handler is this lane's
// persistence path (the mount-time effect is a convergence safety net, not the
// reset path).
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
        // The repro value: a typed name that matches no feat. Also proves the
        // predicate excludes — zero cards alongside the message.
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'zzzq' };

        render(wrap(<Feats />));

        expect(screen.getByRole('status')).toHaveTextContent('No feats match your filters');
        expect(screen.getByRole('status')).toHaveTextContent('Try broadening your search or resetting the filters.');
        expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
        expect(count2024Cards()).toBe(0);
    });

    it('Reset restores the defaults, re-renders the list without the empty state, and PERSISTS the reset (write-through)', () => {
        // A genuinely zero-matching typed name. The bug report's OTHER stale
        // value — a persisted name:"All" — is no longer a zero-match repro:
        // the load point normalizes it to '' and renders the full list (that
        // contract is locked in Feats.legacyAllName.test.jsx).
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'zzqx' };

        render(wrap(<Feats />));
        expect(screen.getByRole('status')).toHaveTextContent('No feats match your filters');

        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

        // The list re-renders fully and the empty state is gone — this is also
        // the negative guard: matching items never show the empty state.
        expect(count2024Cards()).toBe(2);
        expect(screen.getByTestId('feat2024-Actor')).toBeInTheDocument();
        expect(screen.getByTestId('feat2024-Alert')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        // This lane persists through the filter form's write-through handler
        // — the reset must land in the store, or a reload resurrects the
        // zero-match filter.
        expect(localStorageModule.__getMockStore().featFilter2024).toEqual(DEFAULT_FEAT_FILTER);
    });
});
