import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams, useNavigate } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';
import EquipmentItems from './EquipmentItems';

// Back-navigation filter re-apply (2026-12-12 run-53 backlog — sibling-lane
// parity with the spells lane: bug-spells-url-filter-params-not-reapplied-on-
// back / acc4acc). The equipment lane loaded URL filter params MOUNT-ONLY
// (the loadEquipmentFilter useState initializer), so Reset-from-deep-link →
// Back left the address bar asserting a filter the UI ignored until a manual
// reload. Mock setup mirrors EquipmentItems.shareUrl.test.jsx (store-backed
// storage + the write-through lane's convergence seeding); the FilterForm
// mock gains a Name input so the typed-filter guard test can drive the real
// setFilter + onFilterChange write-through path.
vi.mock('../../data/dataService', () => ({
    useEquipment: vi.fn(),
    useWeaponProperties: vi.fn(),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys flow through (RuleVersionProvider reads/writes
// ruleVersion through the mocked string helpers below); only the storage
// functions are replaced, routing to the mock store (playbook recipe).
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
        removeLocalStorageItem: vi.fn((key) => { delete store[key]; }),
        getLocalStorageString: vi.fn((key) => store[key]?.toString() ?? null),
        setLocalStorageString: vi.fn((key, value) => { store[key] = value; }),
        __resetStore: resetStore,
        __getMockStore: () => store,
    };
});

vi.mock('./EquipmentFilterForm', () => ({
    default: vi.fn(({ filter, setFilter, onFilterChange }) => (
        <div data-testid="equipment-filter-form">
            <span data-testid="name-value">{filter.name}</span>
            {/* The real form's handleNameChange is setFilter({...filter, name})
                + onFilterChange(newFilter) (the write-through lane persists
                through BOTH); the input lets the typed-filter guard test
                drive that path. */}
            <input
                aria-label="Name"
                value={filter.name}
                onChange={(event) => {
                    const nextFilter = { ...filter, name: event.target.value };
                    setFilter(nextFilter);
                    onFilterChange(nextFilter);
                }}
            />
        </div>
    )),
}));

vi.mock('./WeaponPropertyDescription', () => ({
    default: vi.fn(() => <div data-testid="weapon-property-description" />),
}));

vi.mock('./EquipmentItemList', () => ({
    default: vi.fn(({ filteredItems }) => (
        <div data-testid="equipment-item-list">
            {filteredItems.map((item) => (
                <div key={item.index} id={item.index} data-testid={`item-${item.index}`}>
                    <span>{item.name}</span>
                </div>
            ))}
        </div>
    )),
}));

const { useEquipment, useWeaponProperties } = vi.mocked(await import('../../data/dataService'));
const localStorageModule = await import('../../utils/localStorage');
const { LOCAL_STORAGE_KEYS } = localStorageModule;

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

const wrap = (ui, initialEntries) => (
    <RuleVersionProvider>
        <MemoryRouter initialEntries={initialEntries}>
            {ui}
            <UrlParamsProbe />
            <BackProbe />
        </MemoryRouter>
    </RuleVersionProvider>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);
const itemIds = () => screen.queryAllByTestId(/^item-/).map((el) => el.id);

const mockEquipment = [
    { index: 'backpack', name: 'Backpack', equipment_category: 'Adventuring Gear' },
    { index: 'longsword', name: 'Longsword', equipment_category: 'Weapon', weapon_range: 'Melee' },
    { index: 'rope', name: 'Rope of Climbing', equipment_category: 'Adventuring Gear' },
];

describe('EquipmentItems — Back navigation re-applies the URL filter', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false, error: null, retry: vi.fn() });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });
    });

    it('Reset-from-deep-link then Back re-applies the URL filter (zero matches, empty state, input echo)', () => {
        render(wrap(<EquipmentItems />, ['/equipment-items?name=zzqx']));

        // Mount: the URL filter is applied — zero matches render the empty
        // state and the form reflects the param value.
        expect(itemIds()).toEqual([]);
        expect(screen.getByRole('status')).toHaveTextContent('No equipment items match your filters');
        expect(screen.getByTestId('name-value')).toHaveTextContent('zzqx');

        // Reset: defaults restored AND the stripped URL pushed as a NEW
        // history entry (the Back target only exists because Reset created it).
        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
        expect(itemIds()).toEqual(['backpack', 'longsword', 'rope']);
        expect(urlParams().get('name')).toBeNull();

        // Back: the param-carrying entry returns ...
        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().get('name')).toBe('zzqx');

        // ... and the URL filter is RE-APPLIED to the lane state (pre-fix: the
        // UI kept the reset defaults — the full roster rendered with an empty
        // #name while the address bar asserted the filter, until a manual reload).
        expect(itemIds()).toEqual([]);
        expect(screen.getByRole('status')).toHaveTextContent('No equipment items match your filters');
        expect(screen.getByTestId('name-value')).toHaveTextContent('zzqx');
        // The re-apply persists like any filter change — the lane's unsuffixed
        // shared key mirrors the UI (the convergence effect writes the
        // re-applied filter; write-through is the lane's persistence model).
        expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER].name).toBe('zzqx');
    });

    // The hasFilterParams gate + searchParams-keyed deps: the typed-filter
    // path never carries URL params, so a typed edit after a deep link must
    // drive the list live — the stale URL param never wins over the typing.
    it('typing a name after a URL deep link updates the list live — the effect does not fight the typed path', () => {
        render(wrap(<EquipmentItems />, ['/equipment-items?name=zzqx']));
        expect(screen.getByRole('status')).toHaveTextContent('No equipment items match your filters');

        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'rope' } });

        expect(itemIds()).toEqual(['rope']);
        expect(screen.getByTestId('name-value')).toHaveTextContent('rope');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        // The typing persists through the write-through path ...
        expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER].name).toBe('rope');
        // ... while the stale URL param stays put (typing never rewrites it,
        // and the re-apply effect never re-fires on an unchanged location).
        expect(urlParams().get('name')).toBe('zzqx');
    });

    // Idempotency lock for the equality bail-out: the mount load already
    // applied the URL filter, so the effect must not re-set state — the
    // convergence effect writes the mount filter exactly once.
    it('a param-carrying mount applies the URL filter exactly once (equality bail-out — no churn)', () => {
        render(wrap(<EquipmentItems />, ['/equipment-items?name=zzqx']));

        const writes = localStorageModule.setLocalStorageItem.mock.calls
            .filter(([key]) => key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER);
        expect(writes).toHaveLength(1); // the mount convergence effect, once
    });
});
