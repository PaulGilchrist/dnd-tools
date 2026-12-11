import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Integration coverage for the deep-link "hidden by filters" notice on the
// maneuvers lane — mirrors MonsterSearch.hiddenDeepLink.test.jsx (multiple test
// files per component follow the repo's established pattern).

const useManeuversState = { data: [], loading: false };

vi.mock('../../../../data/dataService', () => ({
    use2024Maneuvers: vi.fn(() => useManeuversState),
}));

vi.mock('../../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys flow through so hand-mirrored copies can't go
// stale; only the storage functions are replaced, routing to the mock store
// (MonsterSearch.hiddenDeepLink.test.jsx recipe).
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
const { scrollIntoView } = await import('../../../../data/utils');

import Maneuvers2024 from './Maneuvers2024';

// Mirrors the live roster's keying: 2024/maneuvers.json carries NO `index`
// field — the card id / ?index= value is slugify(name). Disarming Attack is an
// attack_rider, so the persisted bonus_action filter (the improvement's dirty
// filter) hides it while other cards still render.
const MANEUVERS = [
    { name: 'Disarming Attack', description: 'KnProne on a hit.', actionType: 'attack_rider' },
    { name: 'Feinting Attack', description: 'Advantage on the next attack.', actionType: 'bonus_action' },
    { name: 'Trip Attack', description: 'KnProne with a shove.', actionType: 'attack_rider' },
    { name: 'Rally', description: 'Temp HP for the team.', actionType: 'bonus_action' },
];

const DIRTY_FILTER = { name: '', actionType: 'bonus_action' };
const DEFAULT_FILTER = { name: '', actionType: 'All' };

const renderLane = (search = '') =>
    render(
        <MemoryRouter initialEntries={[`/2024/rules/maneuvers${search}`]}>
            <Maneuvers2024 />
        </MemoryRouter>
    );

describe('Maneuvers2024 — deep-link hidden by filters notice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useManeuversState.data = MANEUVERS;
        useManeuversState.loading = false;
    });

    it('shows a notice when a persisted filter excludes the ?index= target', () => {
        localStorageModule.__getMockStore().maneuversFilter = DIRTY_FILTER;

        renderLane('?index=disarming-attack');

        const notice = screen.getByTestId('deep-link-hidden-notice');
        expect(notice).toHaveTextContent('Disarming Attack is hidden by your current filters. Revealing resets them.');
        // The target card is NOT rendered while hidden — the notice replaces
        // the former silent no-op — and no card is expanded
        expect(document.getElementById('disarming-attack')).toBeNull();
        expect(document.querySelector('.card.active')).toBeNull();
    });

    it('suppresses the empty state while the notice shows — one reset affordance per screen', () => {
        // A name filter that matches nothing ALSO hides the target: the notice
        // must be the only reset affordance (the sibling both-conditions
        // contract — pre-suppression, EmptyFilterState co-rendered with it).
        localStorageModule.__getMockStore().maneuversFilter = { name: 'zzz-no-match', actionType: 'bonus_action' };

        renderLane('?index=disarming-attack');

        expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
        expect(screen.queryByText('No maneuvers match your filters')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
    });

    it('renders the empty state for a zero-match filter with no deep-link target (suppression is notice-conditional)', () => {
        localStorageModule.__getMockStore().maneuversFilter = { name: 'zzz-no-match', actionType: 'All' };

        renderLane();

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(screen.getByText('No maneuvers match your filters')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
    });

    it('no notice + expands + scrolls when the target passes the filter (clean-filter control)', async () => {
        renderLane('?index=disarming-attack');

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(document.querySelector('.card.active')?.id).toBe('disarming-attack');
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('disarming-attack'));
    });

    it('renders no notice for a ?index= that matches no maneuver or is absent', () => {
        renderLane('?index=nonexistent');
        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(document.querySelector('.card.active')).toBeNull();
    });

    it('reveal resets the filter, shows+expands the target, scrolls, and persists the reset (user-initiated)', async () => {
        localStorageModule.__getMockStore().maneuversFilter = DIRTY_FILTER;

        renderLane('?index=disarming-attack');
        expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();

        // The mount-time deep-link scroll is a harmless no-op for a hidden
        // target — let it land, then clear so the post-reveal assertion
        // isolates the reveal-triggered scroll (playbook pitfall).
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
        scrollIntoView.mockClear();

        fireEvent.click(screen.getByTestId('deep-link-reveal'));

        // Notice gone: the target now passes the reset filter and renders
        // expanded (shownCard still carries the deep-link index)
        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(document.querySelector('.card.active')?.id).toBe('disarming-attack');
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('disarming-attack'));
        // The user-initiated reset is what gets persisted — filters were NOT
        // silently rewritten on load, and the persisted key converges to the
        // lane defaults (effect-persist write-through).
        expect(localStorageModule.__getMockStore().maneuversFilter).toEqual(DEFAULT_FILTER);
    });
});
