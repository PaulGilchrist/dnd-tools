// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Feats from './Feats';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Legacy name:"All" normalization (run-70 improvement): pre-refactor filter
// forms persisted the literal 'All' in the feats name field, and showFeat
// treats ANY non-empty name as a literal substring — the persisted value
// (the QA persistent profile's REAL featFilter2024 shape) emptied the 2024
// lane on cold visit. The load path now normalizes name 'All' -> '' beside
// sanitizeFilter (lane-side application of the normalizeBookmarkedFilterValue
// precedent — utils/bookmarkedFilter.js), and the mount seed effect converges
// storage back. This file locks the lane wiring: a legacy name loads as '',
// a non-legacy name loads UNCHANGED, and other fields are untouched. Mock
// setup mirrors Feats.filterConvergence.test.jsx (closest sibling: same
// store-backed storage mock + real RuleVersionProvider); the Feat2024Filter
// mock exposes the filter prop so the loaded in-memory filter is asserted
// directly, not only via storage convergence.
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
    // getVersionedStorageKey / savedFilterNeedsRewrite flow through
    // (RuleVersionProvider reads/writes ruleVersion through the mocked string
    // helpers below); only the storage functions are replaced.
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

// Exposes the loaded in-memory filter (name + minLevel) for direct assertion.
vi.mock('../2024/feats/Feat2024Filter', () => ({
    default: vi.fn(({ filter }) => (
        <div data-testid="feats-filter-form">
            <span data-testid="feats-filter-name">{filter.name}</span>
            <span data-testid="feats-filter-min-level">{filter.minLevel}</span>
        </div>
    )),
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
const { setLocalStorageItem } = localStorageModule;

const mockFeats2024 = [
    { name: 'Actor', type: 'General Feat', repeatable: false },
    { name: 'Alert', type: 'General Feat', repeatable: false },
    { name: 'Observant', type: 'General Feat', repeatable: false },
];

// Mirrors Feats.jsx's module-private DEFAULT_FEAT_FILTER.
const DEFAULT_FEAT_FILTER = { name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };

const wrap = (ui) => (
    <RuleVersionProvider>
        <MemoryRouter>{ui}</MemoryRouter>
    </RuleVersionProvider>
);

const count2024Cards = () => document.querySelectorAll('[data-testid^="feat2024-"]').length;
const filterWrites = () => setLocalStorageItem.mock.calls.filter(([key]) => key === 'featFilter2024');
const filterName = () => screen.getByTestId('feats-filter-name').textContent;

describe('Feats — legacy name:"All" normalization on load (2024)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useVersionedDataState.data = mockFeats2024;
        useVersionedDataState.loading = false;
        localStorageModule.__getMockStore().ruleVersion = '2024';
    });

    // The run-70 repro: the QA persistent profile's REAL persisted shape —
    // defaults-shaped filter with the literal 'All' in name. Pre-fix the
    // name axis matched it as a substring ('Actor'/'Alert'/'Observant'
    // contain no 'all') -> zero cards + EmptyFilterState with "All" sitting
    // in the input. Post-fix: full roster + empty name, storage converged.
    it('loads a persisted legacy name:"All" as an empty name filter', async () => {
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'All' };

        render(wrap(<Feats />));

        // Full roster renders (the name filter no longer empties the lane)...
        await waitFor(() => expect(count2024Cards()).toBe(3));
        // ...the in-memory filter loaded with name ''...
        expect(filterName()).toBe('');
        // ...and the mount seed effect converged storage back to defaults.
        await waitFor(() =>
            expect(localStorageModule.__getMockStore().featFilter2024).toEqual(DEFAULT_FEAT_FILTER)
        );
    });

    // The normalization must touch ONLY the name field — a non-default
    // sibling value survives the load untouched (the spread keeps every
    // other key; sanitizeFilter has already type-repaired before this runs).
    it('normalizes only the name field — other fields are untouched', async () => {
        localStorageModule.__getMockStore().featFilter2024 = {
            ...DEFAULT_FEAT_FILTER, name: 'All', minLevel: 5,
        };

        render(wrap(<Feats />));

        await waitFor(() => expect(count2024Cards()).toBe(3));
        expect(filterName()).toBe('');
        expect(screen.getByTestId('feats-filter-min-level').textContent).toBe('5');
        await waitFor(() =>
            expect(localStorageModule.__getMockStore().featFilter2024).toEqual({
                ...DEFAULT_FEAT_FILTER, minLevel: 5,
            })
        );
    });

    // A non-legacy name value loads UNCHANGED — the exact-match normalization
    // must not treat a real substring query as a sentinel. The saved value
    // equals the cleaned filter, so the compare-before-write effect must NOT
    // rewrite the key.
    it('loads a non-legacy name value unchanged — no rewrite', () => {
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'Observant' };

        render(wrap(<Feats />));

        expect(count2024Cards()).toBe(1);
        expect(screen.getByTestId('feat2024-Observant')).toBeTruthy();
        expect(filterName()).toBe('Observant');
        expect(filterWrites()).toHaveLength(0);
        expect(localStorageModule.__getMockStore().featFilter2024.name).toBe('Observant');
    });
});