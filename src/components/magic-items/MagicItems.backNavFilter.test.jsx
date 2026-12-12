import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams, useNavigate } from 'react-router-dom';

// Back-navigation filter re-apply (2026-12-12 run-53 backlog — sibling-lane
// parity with the spells lane: bug-spells-url-filter-params-not-reapplied-on-
// back / acc4acc). The magic-items lane loaded URL filter params MOUNT-ONLY
// (the loadMagicItemsFilter useState initializer), so Reset-from-deep-link →
// Back left the address bar asserting a filter the UI ignored until a manual
// reload. Mock setup mirrors MagicItems.shareUrl.test.jsx (store-backed
// localStorage); the FilterForm mock gains a Name input so the typed-filter
// guard test can drive the real setFilter path.
const mockMagicItemsState = { data: [], loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataServiceHooks', () => ({
    useMagicItems: vi.fn(() => mockMagicItemsState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys flow through; only the storage functions are
// replaced, routing to the mock store (playbook recipe).
vi.mock('../../utils/localStorage', async (importOriginal) => {
    const actual = await importOriginal();
    const store = {};
    function resetStore() { Object.keys(store).forEach((k) => delete store[k]); }
    const getLocalStorageItem = vi.fn((key) => store[key] ?? null);
    return {
        ...actual,
        getLocalStorageItem,
        // Delegates to the SAME mocked getLocalStorageItem so store seeding
        // flows through. Mirrors the real implementation: array passthrough,
        // wrong-type -> [].
        getLocalStorageList: vi.fn((key) => {
            const value = getLocalStorageItem(key);
            return Array.isArray(value) ? value : [];
        }),
        setLocalStorageItem: vi.fn((key, value) => { store[key] = value; }),
        __resetStore: resetStore,
        __getMockStore: () => store,
    };
});

vi.mock('../common/MagicItemCard', () => ({
    default: vi.fn(({ magicItem }) => (
        <div id={magicItem?.index} className="card" data-testid={`magic-item-card-${magicItem?.index}`}>
            <span>{magicItem?.name}</span>
        </div>
    )),
}));

vi.mock('../common/MagicItemSections', () => ({
    default: {},
}));

vi.mock('../adapters/magicItemAdapters', () => ({
    normalizeMagicItem: vi.fn((item) => item),
}));

vi.mock('../2024/magic-items/MagicItems2024FilterForm', () => ({
    default: vi.fn(({ filter, setFilter }) => (
        <div data-testid="filter-form-2024">
            <span data-testid="name-value">{filter.name}</span>
            {/* The real form's handleNameChange is setFilter({...filter, name})
                + the optional onFilterChange (MagicItems passes setFilter
                only — the change-save effect persists); the input lets the
                typed-filter guard test drive that path. */}
            <input
                aria-label="Name"
                value={filter.name}
                onChange={(event) => setFilter({ ...filter, name: event.target.value })}
            />
        </div>
    )),
}));

const localStorageModule = await import('../../utils/localStorage');

import MagicItems from './MagicItems';

// UrlParamsProbe: the shareUrl/Spells convention — the live router search
// params rendered beside the lane.
function UrlParamsProbe() {
    const [searchParams] = useSearchParams();
    return (
        <div data-testid="url-params">
            {[...searchParams.entries()].map(([key, value]) => `${key}=${value}`).join('&')}
        </div>
    );
}

// BackProbe: navigate(-1) is exactly what the browser Back button drives
// through the router — the MemoryRouter vehicle for walking the history
// stack the Reset push created.
function BackProbe() {
    const navigate = useNavigate();
    return (
        <button data-testid="back" onClick={() => navigate(-1)}>Back</button>
    );
}

const laneElement = (path) => (
    <MemoryRouter initialEntries={[path]}>
        <MagicItems />
        <UrlParamsProbe />
        <BackProbe />
    </MemoryRouter>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);
const cardIds = () => screen.queryAllByTestId(/^magic-item-card-/).map((el) => el.id);

const mockMagicItems = [
    { index: 'sword', name: 'Sword of Sharpness', rarity: 'very rare', type: 'Weapon', requiresAttunement: true },
    { index: 'potion', name: 'Potion of Healing', rarity: 'common', type: 'Potion', requiresAttunement: false },
    { index: 'rope', name: 'Rope of Climbing', rarity: 'common', type: 'Wondrous Item', requiresAttunement: false },
];

describe('MagicItems — Back navigation re-applies the URL filter', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        mockMagicItemsState.data = mockMagicItems;
        mockMagicItemsState.loading = false;
        mockMagicItemsState.error = null;
    });

    it('Reset-from-deep-link then Back re-applies the URL filter (zero matches, empty state, input echo)', () => {
        render(laneElement('/magic-items?name=zzqx'));

        // Mount: the URL filter is applied — zero matches render the empty
        // state and the form reflects the param value.
        expect(cardIds()).toEqual([]);
        expect(screen.getByRole('status')).toHaveTextContent('No magic items match your filters');
        expect(screen.getByTestId('name-value')).toHaveTextContent('zzqx');

        // Reset: defaults restored AND the stripped URL pushed as a NEW
        // history entry (the Back target only exists because Reset created it).
        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
        expect(cardIds()).toEqual(['sword', 'potion', 'rope']);
        expect(urlParams().get('name')).toBeNull();

        // Back: the param-carrying entry returns ...
        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().get('name')).toBe('zzqx');

        // ... and the URL filter is RE-APPLIED to the lane state (pre-fix: the
        // UI kept the reset defaults — the full roster rendered with an empty
        // #name while the address bar asserted the filter, until a manual reload).
        expect(cardIds()).toEqual([]);
        expect(screen.getByRole('status')).toHaveTextContent('No magic items match your filters');
        expect(screen.getByTestId('name-value')).toHaveTextContent('zzqx');
        // The re-apply persists like any filter change — the lane's unsuffixed
        // shared key mirrors the UI (storage is the URL's mirror, not its rival).
        expect(localStorageModule.__getMockStore().magicItemsFilter.name).toBe('zzqx');
    });

    // The hasFilterParams gate + searchParams-keyed deps: the typed-filter
    // path never carries URL params, so a typed edit after a deep link must
    // drive the list live — the stale URL param never wins over the typing.
    it('typing a name after a URL deep link updates the list live — the effect does not fight the typed path', () => {
        render(laneElement('/magic-items?name=zzqx'));
        expect(screen.getByRole('status')).toHaveTextContent('No magic items match your filters');

        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'rope' } });

        expect(cardIds()).toEqual(['rope']);
        expect(screen.getByTestId('name-value')).toHaveTextContent('rope');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        // The typing persists ...
        expect(localStorageModule.__getMockStore().magicItemsFilter.name).toBe('rope');
        // ... while the stale URL param stays put (typing never rewrites it,
        // and the re-apply effect never re-fires on an unchanged location).
        expect(urlParams().get('name')).toBe('zzqx');
    });

    // Idempotency lock for the equality bail-out: the mount load already
    // applied the URL filter, so the effect must not re-set state — a second
    // setFilter would re-run the save-filter effect and double the mount write.
    it('a param-carrying mount applies the URL filter exactly once (equality bail-out — no churn)', () => {
        render(laneElement('/magic-items?name=zzqx'));

        const writes = localStorageModule.setLocalStorageItem.mock.calls.filter(([key]) => key === 'magicItemsFilter');
        expect(writes).toHaveLength(1); // the lane's mount-time save effect, once
    });
});
