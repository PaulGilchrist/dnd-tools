// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Feats from './Feats';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// In-form Reset control (2026-12-13 QA backlog): the 2024 feats lane renders
// the shared FilterResetControl through Feat2024Filter's children slot, gated
// on NON-DEFAULT filter + results-present. Mock setup mirrors
// Feats.emptyState.test.jsx (the write-through in-memory store recipe) — but
// with the REAL Feat2024Filter form rendered (unmocked there; Feats.test.jsx's
// stub ignores children), so the control's in-form placement and the reset's
// field-clearing are locked against the real DOM. The reset is this lane's
// write-through handler: setFilter (UI readback) AND filterChanged (the
// persisted store value) must both fire — a setFilter-only reset would leave
// the non-default filter persisted under featFilter2024.
const useVersionedDataState = { data: [], loading: false };

// importOriginal + spread: useVersionGatedDeepLinkTarget also imports
// getVersionedDataConfig from this module (Feats.emptyState.test.jsx recipe).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
    const actual = await importOriginal();
    return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

// The sibling-version lookup resolves to [] (target found in neither version)
// so these tests stay inert for deep-link concerns.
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
    // functions are replaced, routing to the in-memory store.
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

const seedFilter = (overrides) => {
    localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, ...overrides };
};

describe('Feats — in-form Reset control (FilterResetControl, 2024)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useVersionedDataState.data = mockFeats2024;
        useVersionedDataState.loading = false;
        localStorageModule.__getMockStore().ruleVersion = '2024';
    });

    it('renders no control at defaults — the default state gains zero noise', () => {
        render(wrap(<Feats />));

        expect(count2024Cards()).toBe(2);
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders the control as the LAST child inside the filter form when the filter is non-default and matches results', () => {
        // type=General Feat keeps both mock feats — the results-present leg
        // of the gate. The select axis exercises the persisted-key split too
        // (the 2024 key is the version-suffixed featFilter2024).
        seedFilter({ type: 'General Feat' });

        render(wrap(<Feats />));

        const controls = screen.getAllByTestId('filter-reset-control');
        expect(controls).toHaveLength(1);
        const control = controls[0];
        const form = control.closest('form.filter-form');
        expect(form).not.toBeNull();
        expect(form.lastElementChild).toBe(control);
    });

    it('clicking resets every field to defaults, restores the full roster, and writes through (setFilter + filterChanged)', () => {
        // name:"al" excludes Actor but matches Alert — a non-default filter
        // that still shows results.
        seedFilter({ name: 'al' });

        render(wrap(<Feats />));
        expect(screen.getByTestId('feat2024-Alert')).toBeInTheDocument();
        expect(screen.queryByTestId('feat2024-Actor')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTestId('filter-reset-control'));

        // UI readback (setFilter): every field back to its default ...
        expect(document.querySelector('#name')).toHaveValue('');
        expect(document.querySelector('#type')).toHaveValue('All');
        expect(document.querySelector('#repeatable')).toHaveValue('All');
        expect(document.querySelector('#minLevel')).toHaveValue(0);
        expect(document.querySelector('#abilityScore')).toHaveValue('All');
        // ... the full roster re-renders ...
        expect(count2024Cards()).toBe(2);
        // ... the persisted key converges to the defaults shape — the store IS
        // filterChanged's write, this lane's persistence path ...
        expect(localStorageModule.__getMockStore().featFilter2024).toEqual(DEFAULT_FEAT_FILTER);
        // ... and the control disappears again at defaults.
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders no control on a zero-match — the EmptyFilterState Reset is the sole affordance', () => {
        seedFilter({ name: 'zzqx' });

        render(wrap(<Feats />));

        expect(screen.getByRole('status')).toHaveTextContent('No feats match your filters');
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
    });

    it('keeps the control and the EmptyFilterState Reset mutually exclusive — exactly one reset affordance per screen', () => {
        seedFilter({ name: 'actor' });
        const { unmount } = render(wrap(<Feats />));

        // Non-default + matching: the control is the ONLY reset affordance ...
        expect(screen.getByTestId('filter-reset-control')).toBeInTheDocument();
        expect(screen.queryByText('No feats match your filters')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
        unmount();

        // ... zero-match flips the sole affordance to the empty state's Reset.
        seedFilter({ name: 'zzqx' });
        render(wrap(<Feats />));
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
    });
});