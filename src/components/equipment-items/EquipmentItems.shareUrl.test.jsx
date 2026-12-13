// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams, useLocation } from 'react-router-dom';
import EquipmentItems from './EquipmentItems';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Share-link parity (2026-12-12 run 51 backlog): the equipment lane gained
// the spells lane's shareable-URL contract — URL-param filter loading
// (mount-only, loadEquipmentFilter), the common FilterShareRow copy
// affordance, and the Reset/Reveal filter-param strip (the lane persists
// through write-through + the mount convergence effect). Mock setup mirrors
// EquipmentItems.filterConvergence.test.jsx (closest sibling: same store-
// backed storage mock, same explicit write-through persistence).
//
// Trimmed 2026-12-13 — legs locked elsewhere were removed, not weakened:
// the saved-filter fallback lives in EquipmentItems.test.jsx ("loads saved
// filter from localStorage when no URL index") + equipmentFilterUrl.test.js
// (paramsToFilter null return); the index-only collapse lands clean in
// EquipmentItems.backNavExpansion.test.jsx (user-collapse leg).
vi.mock('../../data/dataService', () => ({
    useEquipment: vi.fn(),
    useWeaponProperties: vi.fn(),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
    // through (RuleVersionProvider reads/writes ruleVersion through the
    // mocked string helpers below); only the storage functions are replaced.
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

vi.mock('./EquipmentFilterForm', () => ({
    default: vi.fn(({ filter }) => (
        <div data-testid="equipment-filter-form">
            {/* The real form renders controlled inputs/selects from these
                values; exposing them lets the lane tests assert the loaded
                filter the form reflects (URL-param load + legacy
                normalization). */}
            <span data-testid="name-value">{filter.name}</span>
            <span data-testid="category-value">{filter.category}</span>
            <span data-testid="bookmarked-value">{filter.bookmarked}</span>
        </div>
    )),
}));

vi.mock('./WeaponPropertyDescription', () => ({
    default: vi.fn(() => <div data-testid="weapon-property-description" />),
}));

vi.mock('./EquipmentItemList', () => ({
    default: vi.fn(({ filteredItems, expandCard }) => (
        <div data-testid="equipment-item-list">
            {filteredItems.map((item) => (
                <div key={item.index} id={item.index} data-testid={`item-${item.index}`}>
                    <span>{item.name}</span>
                    {/* Expand-button convention (EquipmentItems.test.jsx):
                        drives the lane's expandCard(index, expanded) toggle
                        for the ?index= merge tests. */}
                    <button data-testid={`expand-${item.index}`} onClick={() => expandCard(item.index, true)}>Expand</button>
                    <button data-testid={`collapse-${item.index}`} onClick={() => expandCard(item.index, false)}>Collapse</button>
                </div>
            ))}
        </div>
    )),
}));

const { useEquipment, useWeaponProperties } = vi.mocked(await import('../../data/dataService'));
const localStorageModule = await import('../../utils/localStorage');
const { LOCAL_STORAGE_KEYS } = localStorageModule;

// URL probe: renders the live search params under MemoryRouter (the Spells
// .test.jsx UrlParamsProbe convention) — entries join as key=value pairs.
// data-history-key exposes the current history entry's key: a key change
// after a Reset proves a history push occurred (the no-churn guard's only
// observable contract — the URL text alone cannot show a duplicate entry).
function UrlParamsProbe() {
    const [searchParams] = useSearchParams();
    const location = useLocation();
    return (
        <div data-testid="url-params" data-history-key={location.key}>
            {[...searchParams.entries()].map(([key, value]) => `${key}=${value}`).join('&')}
        </div>
    );
}

const mockEquipment = [
    { index: 'backpack', name: 'Backpack', equipment_category: 'Adventuring Gear' },
    { index: 'longsword', name: 'Longsword', equipment_category: 'Weapon', weapon_range: 'Melee' },
    { index: 'rope', name: 'Rope of Climbing', equipment_category: 'Adventuring Gear' },
];

const writeText = vi.fn();
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const setClipboard = (value) => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
};

const wrap = (ui, initialEntries) => (
    <RuleVersionProvider>
        <MemoryRouter initialEntries={initialEntries}>
            {ui}
            <UrlParamsProbe />
        </MemoryRouter>
    </RuleVersionProvider>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);
const itemIds = () => screen.queryAllByTestId(/^item-/).map((el) => el.id);

describe('EquipmentItems — share-link parity', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false, error: null, retry: vi.fn() });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });
        writeText.mockReset();
        writeText.mockResolvedValue(undefined);
        setClipboard({ writeText });
    });

    afterEach(() => {
        // Restore the ambient jsdom clipboard value so tests stay independent
        if (clipboardDescriptor) {
            Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
        } else {
            delete navigator.clipboard;
        }
    });

    describe('URL-param filter loading', () => {
        it('URL params take precedence over the saved filter and converge on mount', () => {
            // A saved filter that would hide the URL target — the URL must win.
            localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = {
                category: 'Weapon', bookmarked: 'All', name: 'longsword', property: 'All', range: 'All'
            };

            render(wrap(<EquipmentItems />, ['/equipment-items?name=rope&category=Adventuring%20Gear']));

            // The exact matching card set renders ...
            expect(itemIds()).toEqual(['rope']);
            // ... the form inputs reflect the param values ...
            expect(screen.getByTestId('name-value')).toHaveTextContent('rope');
            expect(screen.getByTestId('category-value')).toHaveTextContent('Adventuring Gear');
            // ... and the lane's unsuffixed shared key persists the SAME values
            // (the mount convergence effect is the write-through lane's seed).
            expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER]).toEqual({
                category: 'Adventuring Gear', bookmarked: 'All', name: 'rope', property: 'All', range: 'All'
            });
            expect(localStorageModule.__getMockStore().equipmentItemsFilter2024).toBeUndefined();
        });

        // The legacy 'Bookmarked' literal passes the URL clamp — the lane's
        // load path owns normalizing it to 'true' (Bookmarked Only meaning).
        it("normalizes the legacy 'Bookmarked' URL value to 'true' and persists it", () => {
            localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED] = ['backpack'];

            render(wrap(<EquipmentItems />, ['/equipment-items?bookmarked=Bookmarked']));

            expect(itemIds()).toEqual(['backpack']);
            expect(screen.getByTestId('bookmarked-value')).toHaveTextContent('true');
            expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER].bookmarked).toBe('true');
        });

        // ad7bc95 parity at the lane level: a bogus enum clamps to the lane
        // default — the default card set renders, the form shows the default,
        // and the persisted key holds the clamped value.
        it('clamps a bogus category param to the lane default', () => {
            render(wrap(<EquipmentItems />, ['/equipment-items?category=Bogus']));

            expect(itemIds()).toEqual(['backpack', 'longsword', 'rope']);
            expect(screen.getByTestId('category-value')).toHaveTextContent('All');
            expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER].category).toBe('All');
        });
    });

    describe('share row', () => {
        it('copies the shareable URL carrying every filter param key and shows "Link copied"', async () => {
            render(wrap(<EquipmentItems />, ['/equipment-items?name=longsword&category=Weapon']));

            fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

            // All 5 EQUIPMENT_FILTER_PARAM_KEYS in share order, enum axes as
            // 'All' (never empty strings), correct pathname base, no ?index=.
            expect(writeText).toHaveBeenCalledWith(
                `${window.location.origin}${window.location.pathname}?name=longsword&category=Weapon&range=All&property=All&bookmarked=All`
            );
            expect(await screen.findByRole('status')).toHaveTextContent('Link copied');
        });
    });

    // 2026-12-12 run-60 backlog: expand/collapse write through the shared
    // cardIndexParams updater — expand MERGES ?index= into the existing
    // params (a share-link filter survives), collapse strips ONLY ?index=
    // (the filter params remain).
    describe('expand/collapse ?index= merge', () => {
        it('expand MERGES ?index= into the existing filter params', () => {
            render(wrap(<EquipmentItems />, ['/equipment-items?name=rope']));

            expect(itemIds()).toEqual(['rope']);
            fireEvent.click(screen.getByTestId('expand-rope'));

            expect(urlParams().toString()).toBe('name=rope&index=rope');
        });

        it('collapse strips ONLY ?index= — the filter params remain', () => {
            render(wrap(<EquipmentItems />, ['/equipment-items?name=rope&index=rope']));

            fireEvent.click(screen.getByTestId('collapse-rope'));

            expect(urlParams().toString()).toBe('name=rope');
            expect(itemIds()).toEqual(['rope']);
        });
        // (The index-only collapse landing on a clean param set is the
        // backNavExpansion.test.jsx user-collapse leg — same assertion,
        // kept once there inside the history walk.)
    });

    describe('Reset/Reveal param stripping', () => {
        it('Reset strips the URL filter params and preserves ?index=', () => {
            // Dead index + zero-match name filter => EmptyFilterState WITH the
            // dead ?index= still in the URL (the Spells.test.jsx shape).
            render(wrap(<EquipmentItems />, ['/equipment-items?name=zzqx&index=zzqx-nonexistent']));

            fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

            // Defaults restored (write-through persists them) ...
            expect(itemIds()).toEqual(['backpack', 'longsword', 'rope']);
            expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER]).toEqual({
                category: 'All', bookmarked: 'All', name: '', property: 'All', range: 'All'
            });
            // ... every filter param gone, the expansion param survives ...
            expect(urlParams().get('index')).toBe('zzqx-nonexistent');
            expect(urlParams().get('name')).toBeNull();
        });

        // The no-churn guard (shared factory, unit-locked in the sibling
        // monster/magic handler tests): a typed-filter Reset on a clean
        // address bar must not push a history entry. The URL TEXT cannot show
        // a duplicate entry — the history key can (any push mints a new one).
        it('leaves a clean URL untouched on a typed-filter Reset (no history churn)', () => {
            localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = {
                category: 'All', bookmarked: 'All', name: 'zzqx', property: 'All', range: 'All'
            };

            render(wrap(<EquipmentItems />, ['/equipment-items']));

            const historyKey = screen.getByTestId('url-params').dataset.historyKey;
            // Vacuity guard: memory history mints a key per entry — without a
            // real key the no-churn assertion below could never fail.
            expect(historyKey).toBeTruthy();

            fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

            // The Reset ran (the typed zero-match filter is gone) ...
            expect(itemIds()).toEqual(['backpack', 'longsword', 'rope']);
            // ... with NO history push — same entry key, address bar still
            // clean (an unguarded setSearchParams('') would push a duplicate
            // entry and change the key).
            expect(screen.getByTestId('url-params').dataset.historyKey).toBe(historyKey);
            expect(screen.getByTestId('url-params')).toHaveTextContent('');
        });

        it('Reveal strips the URL filter params too — ?index= preserved', () => {
            // The URL carries the filter params that hide the target — the
            // live deep-link shape behind the notice.
            render(wrap(<EquipmentItems />, ['/equipment-items?index=longsword&name=zzqx']));

            expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
            fireEvent.click(screen.getByTestId('deep-link-reveal'));

            // Target revealed under the reset filter ...
            expect(itemIds()).toContain('longsword');
            // ... the hiding filter param is gone ...
            expect(urlParams().get('name')).toBeNull();
            // ... and the expansion param survives.
            expect(urlParams().get('index')).toBe('longsword');
        });
    });
});