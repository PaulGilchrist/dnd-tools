// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Feats from './Feats';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Corrupted-filter convergence (bug-corrupt-filter-no-mount-rewrite-write-through-lanes):
// the 2024 feats seed effect wrote ONLY when nothing was saved ("only writes when
// nothing is saved yet"), so a sanitizeFilter-repaired corrupt featFilter2024 never
// converged back to storage — the corrupt key persisted across reloads and re-warned
// on every load. The repair SEMANTICS (wrong-type repair, stale-key drop) are owned
// by utils/localStorage.test.js; this file locks the lane's wiring: a corrupt saved
// value converges on mount, a clean saved value is left untouched, and a user change
// writes through exactly once (no effect double-write). Mock setup mirrors
// Feats.emptyState.test.jsx (closest sibling: same store-backed storage mock + real
// RuleVersionProvider); the Feat2024Filter mock keeps Feats.test.jsx's change-button
// pattern for the compare-before-write lock.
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
    default: vi.fn(({ onFilterChange }) => (
        <div data-testid="feats-filter-form">
            <button
                onClick={() => onFilterChange({ name: 'Alert', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' })}
            >
                Change filter
            </button>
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
const filterWrites = () => setLocalStorageItem.mock.calls.filter(([key]) => key === 'featFilter2024');

describe('Feats — corrupted-filter convergence on mount (2024)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useVersionedDataState.data = mockFeats2024;
        useVersionedDataState.loading = false;
        localStorageModule.__getMockStore().ruleVersion = '2024';
    });

    // The bug's repro, maximally corrupt in ONE seed: wrong-typed name + minLevel
    // AND a stale key sanitizeFilter drops. Pre-fix the `!savedFilter`-only guard
    // skipped the write — the corrupt key persisted and re-warned on every reload.
    // The exact-equality assertion also rules out a merge-spread rewrite
    // ({...saved, ...filter}) that would keep the stale `environment` key.
    it('rewrites a corrupt saved filter to the cleaned defaults on mount', async () => {
        localStorageModule.__getMockStore().featFilter2024 = {
            name: 123, type: 'All', repeatable: 'All', minLevel: 'x', abilityScore: 'All',
            environment: 'Underground',
        };

        render(wrap(<Feats />));

        // In-memory repair: the lane renders the full list with default filters
        await waitFor(() => expect(count2024Cards()).toBe(2));
        // Storage converged: the corrupt value AND the stale key are gone, replaced
        // by the cleaned filter — storage matches the UI after ONE load.
        await waitFor(() =>
            expect(localStorageModule.__getMockStore().featFilter2024).toEqual(DEFAULT_FEAT_FILTER)
        );
    });

    it('does NOT rewrite an already-clean saved filter — compare-before-write is idempotent', () => {
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER };

        render(wrap(<Feats />));

        expect(count2024Cards()).toBe(2);
        expect(filterWrites()).toHaveLength(0);
    });

    it('a user filter change writes through exactly once — the effect does not double-write', () => {
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER };

        render(wrap(<Feats />));
        setLocalStorageItem.mockClear(); // drop any mount-time write

        fireEvent.click(screen.getByText('Change filter'));

        // The handler's write-through persists the change; the re-run seed
        // effect sees saved === filter and must NOT write again (no write loop).
        expect(filterWrites()).toHaveLength(1);
        expect(filterWrites()[0][1]).toEqual({ ...DEFAULT_FEAT_FILTER, name: 'Alert' });
    });
});