// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// In-form Reset control (2026-12-13 QA backlog): the maneuvers lane renders
// the shared FilterResetControl as the LAST child of its inline filter form,
// gated on NON-DEFAULT filter + results-present. Mock setup mirrors
// Maneuvers2024.hiddenDeepLink.test.jsx — the in-memory store recipe and the
// ruleVersion='2024' context mock (Only2024ContentNotice renders null, keeping
// role=status/button queries unambiguous). The lane is EFFECT-PERSIST: the
// reset's setFilter(defaults) reaches the persisted key (the UNSUFFIXED shared
// maneuversFilter) through the change-save effect — no explicit storage write.
const useManeuversState = { data: [], loading: false };

vi.mock('../../../../data/dataService', () => ({
    use2024Maneuvers: vi.fn(() => useManeuversState),
}));

vi.mock('../../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys flow through so hand-mirrored copies can't go
// stale; only the storage functions are replaced, routing to the mock store.
vi.mock('../../../../utils/localStorage', async (importOriginal) => {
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

// The page renders Only2024ContentNotice, which reads the rule version from
// context — the real hook throws outside a provider (playbook recipe).
const mockRuleVersionState = { ruleVersion: '2024', setRuleVersion: vi.fn() };

vi.mock('../../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

const localStorageModule = await import('../../../../utils/localStorage');

import Maneuvers2024 from './Maneuvers2024';

const MANEUVERS = [
    { name: 'Ambush', description: 'Stealth or Initiative.', actionType: 'skill_check' },
    { name: 'Parry', description: 'Reduce damage.', actionType: 'reaction' },
    { name: 'Trip Attack', description: 'KnProne.', actionType: 'attack_rider' },
    { name: 'Rally', description: 'Temp HP.', actionType: 'bonus_action' },
];

// Mirrors Maneuvers2024.jsx's module-private defaultFilter.
const DEFAULT_FILTER = { name: '', actionType: 'All' };

const renderLane = () =>
    render(
        <MemoryRouter initialEntries={['/2024/rules/maneuvers']}>
            <Maneuvers2024 />
        </MemoryRouter>
    );

const seedFilter = (overrides) => {
    localStorageModule.__getMockStore().maneuversFilter = { ...DEFAULT_FILTER, ...overrides };
};

describe('Maneuvers2024 — in-form Reset control (FilterResetControl)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useManeuversState.data = MANEUVERS;
        useManeuversState.loading = false;
    });

    it('renders no control at defaults — the default state gains zero noise', () => {
        renderLane();

        MANEUVERS.forEach((maneuver) => {
            expect(screen.getByText(maneuver.name)).toBeInTheDocument();
        });
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders the control as the LAST child inside the filter form when the filter is non-default and matches results', () => {
        // actionType=reaction keeps Parry only — the results-present leg of
        // the gate, exercised on the select axis.
        seedFilter({ actionType: 'reaction' });

        renderLane();

        const controls = screen.getAllByTestId('filter-reset-control');
        expect(controls).toHaveLength(1);
        const control = controls[0];
        const form = control.closest('form.filter-form');
        expect(form).not.toBeNull();
        expect(form.lastElementChild).toBe(control);
        expect(screen.getByText('Parry')).toBeInTheDocument();
        expect(screen.queryByText('Ambush')).not.toBeInTheDocument();
    });

    it('clicking resets both fields, restores the full roster, and persists defaults via the change-save effect', () => {
        // name:"parry" on the input axis — a non-default filter that still
        // shows results.
        seedFilter({ name: 'parry' });

        renderLane();
        expect(screen.queryByText('Ambush')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTestId('filter-reset-control'));

        // UI readback (setFilter) ...
        expect(screen.getByLabelText('Search')).toHaveValue('');
        expect(screen.getByLabelText('Action')).toHaveValue('All');
        MANEUVERS.forEach((maneuver) => {
            expect(screen.getByText(maneuver.name)).toBeInTheDocument();
        });
        // ... effect-persist: setFilter alone — the change-save effect
        // converges the UNSUFFIXED shared key to the defaults.
        expect(localStorageModule.__getMockStore().maneuversFilter).toEqual(DEFAULT_FILTER);
        // The control disappears again at defaults.
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders no control on a zero-match — the EmptyFilterState Reset is the sole affordance', () => {
        seedFilter({ name: 'zzqx' });

        renderLane();

        expect(screen.getByText('No maneuvers match your filters')).toBeInTheDocument();
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
    });

    it('keeps the control and the EmptyFilterState Reset mutually exclusive — exactly one reset affordance per screen', () => {
        seedFilter({ name: 'amb' });
        const { unmount } = renderLane();

        // Non-default + matching: the control is the ONLY reset affordance ...
        expect(screen.getByTestId('filter-reset-control')).toBeInTheDocument();
        expect(screen.queryByText('No maneuvers match your filters')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
        unmount();

        // ... zero-match flips the sole affordance to the empty state's Reset.
        seedFilter({ name: 'zzqx' });
        renderLane();
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
    });
});