import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Integration coverage for the deep-link "hidden by filters" notice on the
// feats lane — mirrors Maneuvers2024.hiddenDeepLink.test.jsx (the d62976c
// precedent) with the feats mock set from Feats.filterConvergence.test.jsx.
// The REAL Feat2024/Feat/Feat2024Filter components render here (they are
// self-contained), so the .card/.active/id + filter-select assertions test
// the shipped contracts, not mocks.

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '2024', setRuleVersion: vi.fn() };

// importOriginal + spread: useVersionGatedDeepLinkTarget also imports
// getVersionedDataConfig from this module — a full replacement would leave
// that export undefined ("no export defined" crash).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
    const actual = await importOriginal();
    return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

// The sibling-version lookup in useVersionGatedDeepLinkTarget goes through
// the shared data cache; default resolves to [] (target found in neither
// version) so these tests stay inert for version-gated concerns.
vi.mock('../../data/dataServiceCore', () => ({
    fetchAndCache: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys/getVersionedStorageKey flow through so hand-mirrored
// copies can't go stale (the persisted featFilter2024 assertions use the REAL
// derived key string — playbook: never mock constant modules with invented values).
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
        removeLocalStorageItem: vi.fn((key) => { delete store[key]; }),
        getLocalStorageString: vi.fn((key) => store[key]?.toString() ?? null),
        setLocalStorageString: vi.fn((key, value) => { store[key] = value; }),
        __resetStore: resetStore,
        __getMockStore: () => store,
    };
});

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => useRuleVersionState),
}));

const localStorageModule = await import('../../utils/localStorage');
const { scrollIntoView } = await import('../../data/utils');
const { fetchAndCache } = await import('../../data/dataServiceCore');

import Feats from './Feats';

// Mirrors the live roster's keying: the lane keys cards and ?index= values on
// slugify(name) (Boon Of Fate -> boon-of-fate; the live 2024 data's own index
// field matches the slug today). Boon Of Fate is an Epic Boon Feat, so the
// persisted type=Origin Feat filter hides it while other cards still render.
const FEATS_2024 = [
    { name: 'Boon Of Fate', type: 'Epic Boon Feat', index: 'boon-of-fate' },
    { name: 'Alert', type: 'Origin Feat', index: 'alert' },
    { name: 'Actor', type: 'General Feat', index: 'actor' },
    { name: 'Athlete', type: 'Origin Feat', index: 'athlete' },
];

const FEATS_5E = [
    { index: 'actor', name: 'Actor' },
    { index: 'alert', name: 'Alert' },
];

const ORIGIN_FEAT_FILTER = { name: '', type: 'Origin Feat', repeatable: 'All', minLevel: 0, abilityScore: 'All' };
const DEFAULT_FEAT_FILTER = { name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };

const renderLane = (search = '') =>
    render(
        <MemoryRouter initialEntries={[`/rules/feats${search}`]}>
            <Feats />
        </MemoryRouter>
    );

describe('Feats — deep-link hidden by filters notice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useRuleVersionState.ruleVersion = '2024';
        useVersionedDataState.data = FEATS_2024;
        useVersionedDataState.loading = false;
    });

    it('shows a notice when a persisted filter excludes the ?index= target', () => {
        localStorageModule.__getMockStore().featFilter2024 = ORIGIN_FEAT_FILTER;

        renderLane('?index=boon-of-fate');

        const notice = screen.getByTestId('deep-link-hidden-notice');
        expect(notice).toHaveTextContent('Boon Of Fate is hidden by your current filters. Revealing resets them.');
        // The target card is NOT rendered while hidden — the notice replaces
        // the former silent no-op — and no card is expanded
        expect(document.getElementById('boon-of-fate')).toBeNull();
        expect(document.querySelector('.card.active')).toBeNull();
        // The visible Origin-Feat cards still render, and the filter control
        // is UNTOUCHED on load — filters only change on the user's Reveal
        expect(document.getElementById('alert')).toBeInTheDocument();
        expect(document.getElementById('athlete')).toBeInTheDocument();
        expect(document.querySelector('select[name="type"]')).toHaveValue('Origin Feat');
    });

    it('suppresses the empty state while the notice shows — one reset affordance per screen', () => {
        // A name filter that matches nothing ALSO hides the target: the notice
        // must be the only reset affordance (the sibling both-conditions
        // contract — EmptyFilterState is role=status too, so the co-render
        // would also break single-status-element queries).
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'zzqx' };

        renderLane('?index=boon-of-fate');

        expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
        expect(screen.queryByText('No feats match your filters')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
        expect(screen.getAllByRole('status')).toHaveLength(1);
        expect(screen.getByTestId('deep-link-reveal')).toBeInTheDocument();
    });

    it('renders the empty state for a zero-match filter with no deep-link target (suppression is notice-conditional)', () => {
        localStorageModule.__getMockStore().featFilter2024 = { ...DEFAULT_FEAT_FILTER, name: 'zzqx' };

        renderLane();

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(screen.getByText('No feats match your filters')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
    });

    it('no notice + expands + scrolls when the target passes the filter (clean-filter control)', async () => {
        renderLane('?index=alert');

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(document.querySelector('.card.active')?.id).toBe('alert');
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('alert'));
    });

    it('renders no notice for a ?index= that matches no feat', () => {
        localStorageModule.__getMockStore().featFilter2024 = ORIGIN_FEAT_FILTER;

        renderLane('?index=nonexistent');

        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(document.querySelector('.card.active')).toBeNull();
    });

    it('keys the hidden-target check on slugify(name) — the lane key space — not the data index field', () => {
        // The lane's card ids and ?index= params (and the palette's 2024 feat
        // entries) are slugify(name). If the data's own index field ever drifts
        // from the name slug, the hook must still resolve the target — the
        // lane-side derivation keeps the notice and the card expansion in
        // agreement by construction.
        useVersionedDataState.data = [{ name: 'Boon Of Fate', type: 'Epic Boon Feat', index: 'stale-index' }];
        localStorageModule.__getMockStore().featFilter2024 = ORIGIN_FEAT_FILTER;

        renderLane('?index=boon-of-fate');

        expect(screen.getByTestId('deep-link-hidden-notice')).toHaveTextContent('Boon Of Fate');
    });

    it('reveal resets the filter, shows+expands the target, scrolls, and persists the reset (user-initiated)', async () => {
        localStorageModule.__getMockStore().featFilter2024 = ORIGIN_FEAT_FILTER;

        renderLane('?index=boon-of-fate');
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
        expect(document.querySelector('.card.active')?.id).toBe('boon-of-fate');
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('boon-of-fate'));
        // The user-initiated reset is what gets persisted (this lane is
        // write-through) — filters were NOT silently rewritten on load
        expect(localStorageModule.__getMockStore().featFilter2024).toEqual(DEFAULT_FEAT_FILTER);
    });

    it('5e: flat list with no filter form — the hidden notice never fires, in-version target expands', async () => {
        useRuleVersionState.ruleVersion = '5e';
        useVersionedDataState.data = FEATS_5E;

        renderLane('?index=actor');

        // No filter form under 5e — there is nothing that could hide a target
        expect(document.querySelector('select[name="type"]')).toBeNull();
        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        expect(document.querySelector('.card.active')?.id).toBe('actor');
    });

    it('5e: a version-gated target renders the gated notice — never the hidden-filter notice', async () => {
        useRuleVersionState.ruleVersion = '5e';
        useVersionedDataState.data = FEATS_5E;
        // The sibling lookup finds boon-of-fate in the 2024 dataset
        fetchAndCache.mockImplementation((key) =>
            Promise.resolve(key === 'feats2024' ? [FEATS_2024[0]] : []));

        renderLane('?index=boon-of-fate');

        expect(await screen.findByTestId('version-gated-content-notice')).toHaveTextContent('Boon Of Fate');
        expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
    });
});