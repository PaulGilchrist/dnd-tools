// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EquipmentItems from './EquipmentItems';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// In-form Reset control (2026-12-13 QA backlog): the equipment lane renders
// the shared FilterResetControl as a child of EquipmentFilterForm, gated on
// NON-DEFAULT filter + results-present. Mock setup mirrors
// EquipmentItems.emptyState.test.jsx — with a CHILDREN-PASSING form mock so
// the control renders — and the click flow asserts the lane's REAL
// resetFilters closure, whose WRITE-THROUGH model (setFilter + filterChanged,
// the same handler the deep-link Reveal reuses) persists the defaults.
vi.mock('../../data/dataService', () => ({
    useEquipment: vi.fn(),
    useWeaponProperties: vi.fn(),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides (EquipmentItems.emptyState.test.jsx
    // recipe): the REAL sanitizeFilter/keys flow through (RuleVersionProvider
    // reads ruleVersion through the mocked string helpers); only the storage
    // functions are replaced, routing to the mock store.
    const actual = await importOriginal();
    const store = {};
    function resetStore() { Object.keys(store).forEach((k) => delete store[k]); }
    const getLocalStorageItem = vi.fn((key) => store[key] ?? null);
    return {
        ...actual,
        getLocalStorageItem,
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

// Children-passing form mock (the emptyState sibling's stub ignores children —
// this file needs the control to render inside the form slot).
vi.mock('./EquipmentFilterForm', () => ({
    default: vi.fn(({ children }) => <div data-testid="equipment-filter-form">{children}</div>),
}));

vi.mock('./WeaponPropertyDescription', () => ({
    default: vi.fn(() => <div data-testid="weapon-property-description" />),
}));

vi.mock('./EquipmentItemList', () => ({
    default: vi.fn(({ filteredItems }) => (
        <div data-testid="equipment-item-list">
            {filteredItems.map((item) => (
                <div key={item.index} data-testid={`item-${item.index}`}>
                    <span>{item.name}</span>
                </div>
            ))}
        </div>
    )),
}));

const { useEquipment, useWeaponProperties } = vi.mocked(await import('../../data/dataService'));
const localStorageModule = await import('../../utils/localStorage');

const mockEquipment = [
    { index: 'backpack', name: 'Backpack', equipment_category: 'Adventuring Gear', cost: { quantity: 2, unit: 'gp' }, weight: 5 },
    { index: 'longsword', name: 'Longsword', equipment_category: 'Weapon', weapon_category: 'Martial', weapon_range: 'Melee', cost: { quantity: 15, unit: 'gp' }, weight: 3 },
];

// Mirrors EquipmentItems.jsx's module-private DEFAULT_EQUIPMENT_FILTER.
const DEFAULT_EQUIPMENT_FILTER = { category: 'All', bookmarked: 'All', name: '', property: 'All', range: 'All' };

const wrap = (ui) => (
    <RuleVersionProvider>
        <MemoryRouter>{ui}</MemoryRouter>
    </RuleVersionProvider>
);

const renderLane = () => render(wrap(<EquipmentItems />));

const seedFilter = (overrides) => {
    localStorageModule.__getMockStore().equipmentItemsFilter = { ...DEFAULT_EQUIPMENT_FILTER, ...overrides };
};

describe('EquipmentItems — in-form Reset control (FilterResetControl)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });
    });

    it('renders no control at defaults — the default state gains zero noise', () => {
        renderLane();

        expect(screen.getByTestId('item-backpack')).toBeInTheDocument();
        expect(screen.getByTestId('item-longsword')).toBeInTheDocument();
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders the control INSIDE the filter form when the filter is non-default and matches results', () => {
        seedFilter({ name: 'back' });

        renderLane();

        const control = screen.getByTestId('filter-reset-control');
        expect(control).toBeInTheDocument();
        // Inside the lane's filter form (the children-passing form mock).
        expect(control.closest('[data-testid="equipment-filter-form"]')).not.toBeNull();
    });

    it('clicking resets the filter to defaults, restores the full roster, and persists via the write-through model', () => {
        seedFilter({ name: 'back' });

        renderLane();
        expect(screen.queryByTestId('item-longsword')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTestId('filter-reset-control'));

        // The full roster re-renders. This lane persists through onFilterChange
        // (write-through, NOT a change effect) — resetFilters calls BOTH
        // setFilter(next) and filterChanged(next), the same handler the
        // deep-link Reveal reuses — so the store converges synchronously.
        expect(screen.getByTestId('item-backpack')).toBeInTheDocument();
        expect(screen.getByTestId('item-longsword')).toBeInTheDocument();
        expect(localStorageModule.__getMockStore().equipmentItemsFilter).toEqual(DEFAULT_EQUIPMENT_FILTER);
        // The control disappears again at defaults.
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders no control on a zero-match — the EmptyFilterState Reset is the sole affordance', () => {
        seedFilter({ name: 'zzz-no-match' });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No equipment items match your filters');
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
    });
});