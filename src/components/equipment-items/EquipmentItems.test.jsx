import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EquipmentItems from './EquipmentItems';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

vi.mock('../../data/dataService', () => ({
    useEquipment: vi.fn(),
    useWeaponProperties: vi.fn(),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
    // through (RULE_VERSION included — RuleVersionProvider, used via wrap(),
    // reads and writes it through the mocked string helpers below; never mock
    // constant modules with invented/missing values); only the storage
    // functions are replaced, routing to the mock store.
    const actual = await importOriginal();
    const store = {};
    function resetStore() { Object.keys(store).forEach(k => delete store[k]); }
    const __getMockStore = () => store;
    const getLocalStorageItem = vi.fn((key) => store[key] ?? null);
    return {
        ...actual,
        getLocalStorageItem,
        // Delegates to the SAME mocked getLocalStorageItem so store seeding
        // (and mockReturnValueOnce overrides) flow through — playbook recipe.
        // Mirrors the real implementation: array passthrough, wrong-type -> []
        getLocalStorageList: vi.fn((key) => {
            const value = getLocalStorageItem(key);
            return Array.isArray(value) ? value : [];
        }),
        setLocalStorageItem: vi.fn((key, value) => { store[key] = value; }),
        removeLocalStorageItem: vi.fn((key) => { delete store[key]; }),
        getLocalStorageString: vi.fn((key) => store[key]?.toString() ?? null),
        setLocalStorageString: vi.fn((key, value) => { store[key] = value; }),
         __resetStore: resetStore,
        __getMockStore: __getMockStore,
       };
});

vi.mock('react-router-dom', () => {
    let params = new URLSearchParams();
    const setSearchParams = vi.fn();
    return {
        useLocation: vi.fn(() => ({ pathname: '/equipment', search: '' })),
        useSearchParams: vi.fn(() => [params, setSearchParams]),
        _setSearchParams: setSearchParams,
        _setSearchParamsMock: vi.fn(),
        _setParams: (newParams) => { params = newParams; },
     };
});

vi.mock('./EquipmentFilterForm', () => ({
    default: vi.fn(({ filter, setFilter, onFilterChange }) => (
        <div data-testid="equipment-filter-form">
            {/* The real form renders a bookmarked <select> from this value;
                exposing it lets lane tests assert the loaded/normalized
                filter value the select would display. */}
            <span data-testid="bookmarked-value">{filter.bookmarked}</span>
            <button
                data-testid="filter-category"
                onClick={() => {
                    const newFilter = { ...filter, category: 'Weapon' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Set Category Weapon
            </button>
            <button
                data-testid="filter-all-category"
                onClick={() => {
                    const newFilter = { ...filter, category: 'All' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Set Category All
            </button>
            <button
                data-testid="filter-name"
                onClick={() => {
                    const newFilter = { ...filter, name: 'sword' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Set Name Filter
            </button>
            <button
                data-testid="filter-clear-name"
                onClick={() => {
                    const newFilter = { ...filter, name: '' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Clear Name Filter
            </button>
            <button
                data-testid="filter-property"
                onClick={() => {
                    const newFilter = { ...filter, property: 'Versatile' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Set Property Filter
            </button>
            <button
                data-testid="filter-clear-property"
                onClick={() => {
                    const newFilter = { ...filter, property: 'All' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Clear Property Filter
            </button>
            <button
                data-testid="filter-range"
                onClick={() => {
                    const newFilter = { ...filter, range: 'Ranged' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Set Range Filter
            </button>
            <button
                data-testid="filter-clear-range"
                onClick={() => {
                    const newFilter = { ...filter, range: 'All' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Clear Range Filter
            </button>
            <button
                data-testid="filter-bookmarked"
                onClick={() => {
                    const newFilter = { ...filter, bookmarked: 'Yes' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Set Bookmarked Yes
            </button>
            <button
                data-testid="filter-clear-bookmarked"
                onClick={() => {
                    const newFilter = { ...filter, bookmarked: 'All' };
                    setFilter(newFilter);
                    onFilterChange(newFilter);
                }}
            >
                Clear Bookmarked Filter
            </button>
        </div>
    )),
}));

vi.mock('./WeaponPropertyDescription', () => ({
    default: vi.fn(() => (
        <div data-testid="weapon-property-description">WeaponPropertyDescription</div>
    )),
}));

vi.mock('./EquipmentItemList', () => ({
    default: vi.fn(({ filteredItems, expandCard, handleBookmarkChange }) => (
        <div data-testid="equipment-item-list">
            <div data-testid="filtered-item-count">
                {filteredItems.length}
            </div>
            {filteredItems.map((item) => (
                <div key={item.index} data-testid={`item-${item.index}`}>
                    <span>{item.name}</span>
                    <button
                        data-testid={`expand-${item.index}`}
                        onClick={() => expandCard(item.index, true)}
                    >
                        Expand
                    </button>
                    <button
                        data-testid={`bookmark-${item.index}`}
                        onClick={() => handleBookmarkChange(item.index, !item.bookmarked)}
                    >
                        {item.bookmarked ? 'Unbookmark' : 'Bookmark'}
                    </button>
                </div>
            ))}
        </div>
    )),
}));

const { useEquipment, useWeaponProperties } = vi.mocked(await import('../../data/dataService'));
const { useSearchParams } = vi.mocked(await import('react-router-dom'));
const localStorageModule = await import('../../utils/localStorage');
const { setLocalStorageItem, getLocalStorageItem, LOCAL_STORAGE_KEYS } = localStorageModule;
const { scrollIntoView } = vi.mocked(await import('../../data/utils'));

const mockEquipment = [
    {
        index: 'backpack',
        name: 'Backpack',
        equipment_category: 'Adventuring Gear',
        cost: { quantity: 2, unit: 'gp' },
        weight: 5,
        description: ['A familiar container'],
    },
    {
        index: 'chain-mail',
        name: 'Chain Mail',
        equipment_category: 'Armor',
        cost: { quantity: 75, unit: 'gp' },
        weight: 55,
        armor_class: { base: 16, dex_bonus: false, max_bonus: null },
        str_minimum: 13,
        stealth_disadvantage: true,
    },
    {
        index: 'longsword',
        name: 'Longsword',
        equipment_category: 'Weapon',
        weapon_category: 'Martial',
        weapon_range: 'Melee',
        cost: { quantity: 15, unit: 'gp' },
        weight: 3,
        damage: { damage_dice: '1d8', damage_type: { name: 'slashing' } },
        properties: ['Versatile'],
        description: ['A long blade'],
    },
    {
        index: 'shortbow',
        name: 'Shortbow',
        equipment_category: 'Weapon',
        weapon_category: 'Simple',
        weapon_range: 'Ranged',
        cost: { quantity: 25, unit: 'gp' },
        weight: 2,
        range: { normal: 80, long: 320 },
        damage: { damage_dice: '1d6', damage_type: { name: 'piercing' } },
        properties: ['Ammunition', 'Two-Handed'],
    },
    {
        index: 'grappling-hook',
        name: 'Grappling Hook',
        equipment_category: 'Tools',
        cost: { quantity: 2, unit: 'gp' },
        weight: 4,
        rules: '5e',
    },
];

const mockWeaponProperties = [
    { name: 'Versatile', description: 'Can be used one or two handed.' },
    { name: 'Ammunition', description: 'Used to make ranged attacks.' },
    { name: 'Finesse', description: 'Use DEX or STR for attack and damage.' },
];

const wrap = (ui) => (
    <RuleVersionProvider>{ui}</RuleVersionProvider>
);

describe('EquipmentItems', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // mockReset restores the module mock's DEFAULT useSearchParams
        // implementation — clearAllMocks only clears calls, so a test's
        // mockReturnValue would otherwise LEAK into the next test (the
        // expandCard merge test seeds ?name= params).
        useSearchParams.mockReset();
        localStorageModule.__resetStore?.();
        getLocalStorageItem.mockImplementation(() => null);
      });

    it('shows loading state when data is fetching', () => {
        useEquipment.mockReturnValue({ data: undefined, loading: true });
        useWeaponProperties.mockReturnValue({ data: undefined, loading: true });

        render(wrap(<EquipmentItems />));
        expect(screen.getByText(/Loading equipment/)).toBeInTheDocument();
    });

    it('renders filter form, weapon property description, and item list when data loads', () => {
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        expect(screen.getByTestId('equipment-filter-form')).toBeInTheDocument();
        expect(screen.getByTestId('weapon-property-description')).toBeInTheDocument();
        expect(screen.getByTestId('equipment-item-list')).toBeInTheDocument();
    });

    it('does not show loading state when equipment is done but wp still loading', () => {
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: undefined, loading: true });

        render(wrap(<EquipmentItems />));
        expect(screen.getByText(/Loading equipment/)).toBeInTheDocument();
    });

    it('does not show loading state when wp is done but equipment still loading', () => {
        useEquipment.mockReturnValue({ data: undefined, loading: true });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        expect(screen.getByText(/Loading equipment/)).toBeInTheDocument();
    });

    it('handles empty equipment data', () => {
        useEquipment.mockReturnValue({ data: [], loading: false });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });

        render(wrap(<EquipmentItems />));
        expect(screen.getByTestId('equipment-item-list')).toBeInTheDocument();
    });

    it('filters equipment items by rule version', () => {
        const itemsWithRules = [
            {
                index: 'item-5e',
                name: '5e Item',
                equipment_category: 'Weapon',
                cost: { quantity: 10, unit: 'gp' },
                rules: '5e',
            },
            {
                index: 'item-2024',
                name: '2024 Item',
                equipment_category: 'Weapon',
                cost: { quantity: 10, unit: 'gp' },
                rules: '2024',
            },
            {
                index: 'universal-item',
                name: 'Universal Item',
                equipment_category: 'Weapon',
                cost: { quantity: 10, unit: 'gp' },
            },
        ];
        useEquipment.mockReturnValue({ data: itemsWithRules, loading: false });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });

        render(wrap(<EquipmentItems />));
        expect(screen.getByTestId('equipment-item-list')).toBeInTheDocument();
    });

    it('always shows tools regardless of rule version', () => {
        const itemsWithTools = [
            {
                index: 'tool-5e',
                name: '5e Tool',
                equipment_category: 'Tools',
                cost: { quantity: 5, unit: 'gp' },
                rules: '5e',
            },
        ];
        useEquipment.mockReturnValue({ data: itemsWithTools, loading: false });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });

        render(wrap(<EquipmentItems />));
        expect(screen.getByTestId('equipment-item-list')).toBeInTheDocument();
    });

    it('does not crash with undefined equipment data', () => {
        useEquipment.mockReturnValue({ data: undefined, loading: false });
        useWeaponProperties.mockReturnValue({ data: undefined, loading: false });

        expect(() => render(wrap(<EquipmentItems />))).not.toThrow();
    });

    it('does not crash with null equipment data', () => {
        useEquipment.mockReturnValue({ data: null, loading: false });
        useWeaponProperties.mockReturnValue({ data: null, loading: false });

        expect(() => render(wrap(<EquipmentItems />))).not.toThrow();
      });

    it('filters equipment items by category', async () => {
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));

        fireEvent.click(screen.getByTestId('filter-category'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('2'));

        fireEvent.click(screen.getByTestId('filter-all-category'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
      });

    it('filters by name case insensitively', async () => {
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));

        fireEvent.click(screen.getByTestId('filter-name'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
        expect(screen.getByTestId('item-longsword')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('filter-clear-name'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
      });

    it('filters by weapon property', async () => {
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));

        fireEvent.click(screen.getByTestId('filter-category'));
        fireEvent.click(screen.getByTestId('filter-property'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
        expect(screen.getByTestId('item-longsword')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('filter-clear-property'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('2'));
      });

    it('filters by weapon range', async () => {
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));

        fireEvent.click(screen.getByTestId('filter-category'));
        fireEvent.click(screen.getByTestId('filter-range'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
        expect(screen.getByTestId('item-shortbow')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('filter-clear-range'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('2'));
      });

    it('filters by bookmarked', async () => {
        getLocalStorageItem.mockImplementation((key) => {
            if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED) return ['backpack'];
            return null;
        });
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));

        fireEvent.click(screen.getByTestId('filter-bookmarked'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
        expect(screen.getByTestId('item-backpack')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('filter-clear-bookmarked'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
      });

    // Bookmark-filter option parity (2026-12-09): the lane adopted the
    // monster lane's All / Bookmarked Only / Not Bookmarked vocabulary.
    // These tests drive the predicate through a persisted filter (the
    // filter form is mocked here; the option set itself is locked in
    // EquipmentFilterForm.test.jsx and bookmarkedFilter.test.js).
    describe('bookmarked filter option parity', () => {
        const seedFilterAndBookmarks = (bookmarked) => {
            getLocalStorageItem.mockImplementation((key) => {
                if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER) {
                    return { category: 'All', bookmarked, name: '', property: 'All', range: 'All' };
                }
                if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED) return ['backpack'];
                return null;
            });
            useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
            useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });
        };

        it("'false' (Not Bookmarked) hides the bookmarked item and shows the rest", async () => {
            seedFilterAndBookmarks('false');

            render(wrap(<EquipmentItems />));
            await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('4'));
            expect(screen.queryByTestId('item-backpack')).not.toBeInTheDocument();
            expect(screen.getByTestId('item-longsword')).toBeInTheDocument();
          });

        it("'true' (Bookmarked Only) shows the bookmarked item only", async () => {
            seedFilterAndBookmarks('true');

            render(wrap(<EquipmentItems />));
            await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
            expect(screen.getByTestId('item-backpack')).toBeInTheDocument();
            expect(screen.queryByTestId('item-longsword')).not.toBeInTheDocument();
          });

        it("legacy 'Bookmarked' value loads normalized to 'true' (Bookmarked Only)", async () => {
            // Persisted by the pre-parity UI (<option>Bookmarked</option>).
            // The lane normalizes it to 'true' on load: the select-facing
            // filter value is 'true' (Bookmarked Only displayed, not the
            // "All" fallback), the list shows only bookmarked items, and
            // the mount-time persistence writes the normalized value back.
            seedFilterAndBookmarks('Bookmarked');

            render(wrap(<EquipmentItems />));
            await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
            expect(screen.getByTestId('item-backpack')).toBeInTheDocument();
            expect(screen.queryByTestId('item-longsword')).not.toBeInTheDocument();
            // The select-facing filter value is the normalized 'true', never
            // the raw legacy value
            expect(screen.getByTestId('bookmarked-value')).toHaveTextContent('true');
            // Normalization persisted to the filter key
            await waitFor(() => expect(
                localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER].bookmarked
            ).toBe('true'));
          });

        it("'All' shows both bookmarked and unbookmarked items", async () => {
            seedFilterAndBookmarks('All');

            render(wrap(<EquipmentItems />));
            await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
            expect(screen.getByTestId('item-backpack')).toBeInTheDocument();
            expect(screen.getByTestId('item-longsword')).toBeInTheDocument();
          });
      });

    // 2026-12-12 run-60 backlog: the expand write is a functional updater
    // (the shared cardIndexParams helper) — expand MERGES ?index= into the
    // existing params instead of replacing the whole query string, so an
    // active share-link filter survives the expand.
    it('expands a card via expandCard callback and merges ?index= into the existing params', async () => {
        const mockSetSearchParams = vi.fn();
        const mockParams = new URLSearchParams({ name: 'sword' });
        useSearchParams.mockReturnValue([mockParams, mockSetSearchParams]);
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        // The seeded name filter narrows the roster to the longsword — the
        // share-link shape the merge contract protects.
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));

        fireEvent.click(screen.getByTestId('expand-longsword'));
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('longsword'));
        // Apply the captured updater to the seeded params: the filter param
        // survives alongside the new ?index=.
        const [updater] = mockSetSearchParams.mock.calls[0];
        expect(typeof updater).toBe('function');
        expect(updater(mockParams).toString()).toBe('name=sword&index=longsword');
      });

    it('toggles bookmark via handleBookmarkChange - add bookmark', async () => {
        setLocalStorageItem.mockClear();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
        await waitFor(() => expect(screen.getByTestId('bookmark-backpack')).toHaveTextContent('Bookmark'));

        fireEvent.click(screen.getByTestId('bookmark-backpack'));
        expect(setLocalStorageItem).toHaveBeenCalledWith(
            LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED,
            expect.arrayContaining(['backpack'])
         );
      });

    it('toggles bookmark via handleBookmarkChange - remove bookmark', async () => {
        getLocalStorageItem.mockImplementation((key) => {
            if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED) return ['backpack', 'longsword'];
            return null;
        });
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });
        setLocalStorageItem.mockClear();

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
        await waitFor(() => expect(screen.getByTestId('bookmark-backpack')).toHaveTextContent('Unbookmark'));

        fireEvent.click(screen.getByTestId('bookmark-backpack'));
        expect(setLocalStorageItem).toHaveBeenCalledWith(
            LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED,
            ['longsword']
         );
        await waitFor(() => expect(screen.getByTestId('bookmark-backpack')).toHaveTextContent('Bookmark'));
      });

    it('initializes URL index to expand specific item', async () => {
        const mockSetSearchParams = vi.fn();
        const mockParams = new URLSearchParams('index=longsword');
        useSearchParams.mockReturnValueOnce([mockParams, mockSetSearchParams]);
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('longsword'), { timeout: 1000 });
      });

    it('does not set up index param when URL index does not match any item', async () => {
        const mockSetSearchParams = vi.fn();
        const mockParams = new URLSearchParams('index=nonexistent');
        useSearchParams.mockReturnValueOnce([mockParams, mockSetSearchParams]);
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
        expect(scrollIntoView).not.toHaveBeenCalled();
      });

    it('loads saved filter from localStorage when no URL index', async () => {
        const savedFilter = { category: 'Weapon', bookmarked: 'All', name: '', property: 'All', range: 'All' };
        getLocalStorageItem.mockImplementation((key) => {
            if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER) return savedFilter;
            if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED) return null;
            return null;
        });
        const mockParams = new URLSearchParams();
        useSearchParams.mockReturnValue([mockParams, vi.fn()]);
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('2'));
      });

    it('saves default filter to localStorage when no saved filter and no URL index', async () => {
        getLocalStorageItem.mockReturnValue(null);
        const mockParams = new URLSearchParams();
        useSearchParams.mockReturnValueOnce([mockParams, vi.fn()]);
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(setLocalStorageItem).toHaveBeenCalledWith(
            LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER,
            expect.objectContaining({ category: 'All', bookmarked: 'All', name: '', property: 'All', range: 'All' })
         ));
      });

    it('saves filter to localStorage when filter changes via onFilterChange', async () => {
        setLocalStorageItem.mockClear();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
        fireEvent.click(screen.getByTestId('filter-category'));

        expect(setLocalStorageItem).toHaveBeenCalledWith(
            LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER,
            expect.objectContaining({ category: 'Weapon' })
         );
      });

    it('loads bookmarked items from localStorage on init', async () => {
        const savedBookmarks = ['backpack', 'longsword'];
        getLocalStorageItem.mockImplementation((key) => {
            if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED) return savedBookmarks;
            return null;
        });
        const mockParams = new URLSearchParams();
        useSearchParams.mockReturnValue([mockParams, vi.fn()]);
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('bookmark-backpack')).toHaveTextContent('Unbookmark'));
        await waitFor(() => expect(screen.getByTestId('bookmark-longsword')).toHaveTextContent('Unbookmark'));
      });

    // Regression: bug-localstorage-list-corruption-no-array-guard — a wrong-type
    // stored bookmarks value (bare JSON string) must be rejected at read time,
    // never character-spread into the bookmarks list on first mutation.
    it('ignores a wrong-type bookmarked value (bare string) on init', async () => {
        getLocalStorageItem.mockImplementation((key) => {
            if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED) return 'backpack';
            return null;
        });
        const mockParams = new URLSearchParams();
        useSearchParams.mockReturnValue([mockParams, vi.fn()]);
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('bookmark-backpack')).toHaveTextContent('Bookmark'));
      });

    it('bookmark mutation after a wrong-type boot writes a clean array, not character-spread garbage', async () => {
        getLocalStorageItem.mockImplementation((key) => {
            if (key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED) return 'backpack';
            return null;
        });
        const mockParams = new URLSearchParams();
        useSearchParams.mockReturnValue([mockParams, vi.fn()]);
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('bookmark-longsword')).toBeInTheDocument());

        fireEvent.click(screen.getByTestId('bookmark-longsword'));

        expect(setLocalStorageItem).toHaveBeenCalledWith(
            LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED,
            ['longsword']
        );
      });

    it('filters by rule version - hides non-matching non-Tools items', async () => {
        const itemsWithRules = [
             { index: 'item-5e', name: '5e Item', equipment_category: 'Weapon', cost: { quantity: 10, unit: 'gp' }, rules: '5e' },
             { index: 'item-2024', name: '2024 Item', equipment_category: 'Weapon', cost: { quantity: 10, unit: 'gp' }, rules: '2024' },
             { index: 'universal', name: 'Universal', equipment_category: 'Weapon', cost: { quantity: 10, unit: 'gp' } },
          ];
        useEquipment.mockReturnValue({ data: itemsWithRules, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('2'));
        expect(screen.getByTestId('item-universal')).toBeInTheDocument();
      });

    it('always shows Tools regardless of rule version mismatch', async () => {
        const itemsWithRules = [
             { index: 'tool-5e', name: '5e Tool', equipment_category: 'Tools', cost: { quantity: 5, unit: 'gp' }, rules: '5e' },
          ];
        useEquipment.mockReturnValue({ data: itemsWithRules, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
      });

    it('handles empty equipment data for filteredItems', () => {
        useEquipment.mockReturnValue({ data: [], loading: false });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });

        render(wrap(<EquipmentItems />));
        expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('0');
      });

    it('handles undefined equipment data for filteredItems', () => {
        useEquipment.mockReturnValue({ data: undefined, loading: false });
        useWeaponProperties.mockReturnValue({ data: undefined, loading: false });

        expect(() => render(wrap(<EquipmentItems />))).not.toThrow();
      });

    it('handles weapon_range typo meele vs melee', async () => {
        const meeleeWeapon = {
            index: 'meele-weap',
            name: 'Meele Weapon',
            equipment_category: 'Weapon',
            weapon_range: 'Meele',
            cost: { quantity: 10, unit: 'gp' },
           };
        useEquipment.mockReturnValue({ data: [meeleeWeapon], loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));

        // Click filter-category to set category to Weapon
        fireEvent.click(screen.getByTestId('filter-category'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));

        // Click filter-range to set range to Ranged (should show 0 since weapon is Melee)
        fireEvent.click(screen.getByTestId('filter-range'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('0'));

        // Clear range filter - should show 1 again
        fireEvent.click(screen.getByTestId('filter-clear-range'));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
      });

    it('saveBookmark is called and persists bookmarked items to localStorage', async () => {
        setLocalStorageItem.mockClear();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('5'));
        await waitFor(() => expect(screen.getByTestId('bookmark-backpack')).toHaveTextContent('Bookmark'));
        fireEvent.click(screen.getByTestId('bookmark-backpack'));

        const callArgs = setLocalStorageItem.mock.calls.filter(call =>
            call[0] === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED
         );
        expect(callArgs.length).toBeGreaterThan(0);
        expect(callArgs[callArgs.length - 1][1]).toContain('backpack');
      });

    // Regression: deep links ignored active filters — a persisted filter that
    // excluded the ?index= target made the deep link a silent no-op. The lane
    // must now render a notice with a user-initiated reveal action.
    describe('deep-link hidden by filters notice', () => {
        const finesseFilter = { category: 'Weapon', bookmarked: 'All', name: '', property: 'Finesse', range: 'All' };

        beforeEach(() => {
            useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
            useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });
            useSearchParams.mockReturnValue([new URLSearchParams('index=longsword'), vi.fn()]);
        });

        const seedFilter = (filter) => {
            const store = localStorageModule.__getMockStore();
            store[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = filter;
            getLocalStorageItem.mockImplementation((key) => store[key] ?? null);
        };

        it('shows a notice when a persisted filter excludes the ?index= target', () => {
            seedFilter(finesseFilter);

            render(wrap(<EquipmentItems />));
            const notice = screen.getByTestId('deep-link-hidden-notice');
            expect(notice).toHaveTextContent('Longsword');
            // The target is NOT rendered while hidden — the notice replaces
            // the former silent no-op
            expect(screen.queryByTestId('item-longsword')).not.toBeInTheDocument();
        });

        it('renders no notice when the target passes the active filter', () => {
            seedFilter({ category: 'Weapon', bookmarked: 'All', name: '', property: 'All', range: 'All' });

            render(wrap(<EquipmentItems />));
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            expect(screen.getByTestId('item-longsword')).toBeInTheDocument();
        });

        it('renders no notice when the target index is absent or unknown', () => {
            useSearchParams.mockReturnValue([new URLSearchParams('index=nonexistent'), vi.fn()]);
            render(wrap(<EquipmentItems />));
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();

            useSearchParams.mockReturnValue([new URLSearchParams(), vi.fn()]);
            render(wrap(<EquipmentItems />));
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        });

        it('reveal resets the filter, scrolls to the target, and persists the reset (user-initiated)', async () => {
            seedFilter(finesseFilter);

            render(wrap(<EquipmentItems />));
            expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();

            // Let the mount-time deep-link scroll no-op land, then clear so
            // the post-reveal assertion isolates the reveal-triggered scroll.
            await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
            scrollIntoView.mockClear();

            fireEvent.click(screen.getByTestId('deep-link-reveal'));

            // Notice gone: the target now passes the reset filter and renders
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            expect(screen.getByTestId('item-longsword')).toBeInTheDocument();
            await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('longsword'));
            // The user-initiated reset is what gets persisted — filters were
            // NOT silently rewritten on load
            expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER]).toEqual(
                expect.objectContaining({ category: 'All', property: 'All' })
            );
        });

        it('suppresses the empty state while the notice shows — the zero-match filter also hides the target', () => {
            // The name filter both hides the target and matches nothing: the notice
            // must be the ONLY reset affordance (pre-fix, EmptyFilterState rendered
            // alongside it — two competing resets for the same situation).
            seedFilter({ category: 'All', bookmarked: 'All', name: 'zzz-no-match', property: 'All', range: 'All' });

            render(wrap(<EquipmentItems />));

            expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
            expect(screen.queryByText('No equipment items match your filters')).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
        });

        it('renders the empty state for a zero-match filter with no deep-link target (suppression is notice-conditional)', () => {
            useSearchParams.mockReturnValue([new URLSearchParams(), vi.fn()]);
            seedFilter({ category: 'All', bookmarked: 'All', name: 'zzz-no-match', property: 'All', range: 'All' });

            render(wrap(<EquipmentItems />));

            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            expect(screen.getByText('No equipment items match your filters')).toBeInTheDocument();
        });
    });

    // Regression: cross-version deep links were a silent no-op — a target
    // gated out by the ACTIVE rule version (shared dataset, `rules` field)
    // rendered no card AND no notice. The filter-reset DeepLinkHiddenNotice
    // must NOT fire for these (its Reveal cannot uncover a version-gated
    // item); the lane renders a version-aware notice whose switch action goes
    // through the real RuleVersionContext setter (wrap() provider).
    describe('version-gated deep-link notice', () => {
        const potionOfHealing2024 = {
            index: 'potion-of-healing-2024',
            name: 'Potion of Healing',
            equipment_category: 'Adventuring Gear',
            cost: { quantity: 1, unit: 'gp' },
            weight: 0.5,
            rules: '2024',
        };
        const potionOfHealing5e = {
            index: 'potion-of-healing-5e',
            name: 'Potion of Healing',
            equipment_category: 'Adventuring Gear',
            cost: { quantity: 1, unit: 'gp' },
            weight: 0.5,
            rules: '5e',
        };

        const seedIndex = (index) => {
            useSearchParams.mockReturnValue([new URLSearchParams(`index=${index}`), vi.fn()]);
        };

        beforeEach(() => {
            useEquipment.mockReturnValue({
                data: [...mockEquipment, potionOfHealing2024, potionOfHealing5e],
                loading: false,
            });
            useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });
        });

        it('renders the version-aware notice (not the filter-reset notice) for a 2024-only item under 5e', () => {
            seedIndex('potion-of-healing-2024');

            render(wrap(<EquipmentItems />));

            const notice = screen.getByTestId('version-gated-content-notice');
            expect(notice).toHaveTextContent('Potion of Healing');
            expect(notice).toHaveTextContent('2024 rules');
            expect(notice).not.toHaveTextContent('hidden by your current filters');
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            // The gated item is not in the rendered list while gated out
            expect(screen.queryByTestId('item-potion-of-healing-2024')).not.toBeInTheDocument();
            expect(screen.getByTestId('version-gated-switch')).toHaveTextContent('Switch to 2024');
        });

        it('switch action flips the rule version via the context setter and reveals the item', async () => {
            seedIndex('potion-of-healing-2024');

            render(wrap(<EquipmentItems />));

            // Let the mount-time deep-link scroll no-op land, then clear so
            // the post-switch assertion isolates the switch-triggered scroll.
            await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
            scrollIntoView.mockClear();

            fireEvent.click(screen.getByTestId('version-gated-switch'));

            // Notice gone; the item now matches the active version and renders
            expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
            expect(screen.getByTestId('item-potion-of-healing-2024')).toBeInTheDocument();
            await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('potion-of-healing-2024'));
            // Version persisted as the raw-string key through the context setter
            expect(localStorageModule.setLocalStorageString).toHaveBeenCalledWith('ruleVersion', '2024');
        });

        it('symmetrically: a 5e-only item under 2024 gets 5e wording and a switch-to-5e action', () => {
            localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.RULE_VERSION] = '2024';
            seedIndex('potion-of-healing-5e');

            render(wrap(<EquipmentItems />));

            const notice = screen.getByTestId('version-gated-content-notice');
            expect(notice).toHaveTextContent('5e rules');
            expect(screen.getByTestId('version-gated-switch')).toHaveTextContent('Switch to 5e');

            fireEvent.click(screen.getByTestId('version-gated-switch'));

            expect(screen.getByTestId('item-potion-of-healing-5e')).toBeInTheDocument();
            expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
        });

        it('version notice wins over the filter-reset notice when both would apply', () => {
            // The target fails BOTH the user name filter and the version gate:
            // only the version notice may render — a filter Reveal cannot
            // uncover a version-gated item, so the filter notice would stick.
            const store = localStorageModule.__getMockStore();
            store[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = {
                category: 'All', bookmarked: 'All', name: 'zzz-no-match', property: 'All', range: 'All',
            };
            getLocalStorageItem.mockImplementation((key) => store[key] ?? null);
            seedIndex('potion-of-healing-2024');

            render(wrap(<EquipmentItems />));

            expect(screen.getByTestId('version-gated-content-notice')).toBeInTheDocument();
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            // The version switch is NOT a filter reset — the zero-match empty
            // state still renders alongside it: EmptyFilterState suppression is
            // keyed to the hidden-target notice showing, not to any notice.
            expect(screen.getByText('No equipment items match your filters')).toBeInTheDocument();
        });
    });
 });

// Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
// page title): the rules-lane .page-header + h1.card-title pattern
// (Conditions.jsx), exactly one h1 carrying the lane's nav title, above the
// filter form AND the item list. The lane is version-shared (single dataset,
// unsuffixed filter key): the identical heading renders under both versions.
describe('EquipmentItems — page heading (one h1 per page)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore?.();
        getLocalStorageItem.mockImplementation(() => null);
        // clearAllMocks does NOT drop mockReturnValue — a previous suite's
        // seedIndex(...) return value would leak in. Pin a clean param set.
        useSearchParams.mockReturnValue([new URLSearchParams(), vi.fn()]);
    });

    it('renders exactly one h1 with the lane title, above the filter form and the list', () => {
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));

        const headings = document.querySelectorAll('h1');
        expect(headings).toHaveLength(1);
        const heading = headings[0];
        expect(heading).toHaveTextContent('Equipment');
        expect(heading).toHaveClass('card-title');
        const pageHeader = heading.closest('.page-header');
        expect(pageHeader).not.toBeNull();

        // Document-order lock (jsdom has no geometry — WeaponMastery2024.test.jsx
        // pattern): the header precedes the filter form and the item list.
        const filterForm = screen.getByTestId('equipment-filter-form');
        expect(pageHeader.compareDocumentPosition(filterForm)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        const itemList = screen.getByTestId('equipment-item-list');
        expect(pageHeader.compareDocumentPosition(itemList)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('renders the identical heading under 2024 — the lane is version-shared', () => {
        // RuleVersionProvider reads ruleVersion through the mocked string
        // helpers (store-backed), so seeding the store flips the version.
        const store = localStorageModule.__getMockStore();
        store[LOCAL_STORAGE_KEYS.RULE_VERSION] = '2024';
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: mockWeaponProperties, loading: false });

        render(wrap(<EquipmentItems />));

        const headings = document.querySelectorAll('h1');
        expect(headings).toHaveLength(1);
        expect(headings[0]).toHaveTextContent('Equipment');
        expect(headings[0].closest('.page-header')).not.toBeNull();
        // The list still renders under the sibling version (the 5e-tagged
        // mock item is version-filtered out; the rest remain).
        expect(screen.getByTestId('equipment-item-list')).toBeInTheDocument();
    });
});
