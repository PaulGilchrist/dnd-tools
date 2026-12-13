// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EquipmentItems from './EquipmentItems';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Genuine-zero-match empty state (2026-12-10 empty-state-parity backlog):
// the equipment lane previously rendered a SILENT empty list. Mock setup
// mirrors EquipmentItems.test.jsx — the in-memory store routes through the
// mocked storage functions, so the Reset button's explicit write-through
// (this lane persists via onFilterChange, not an effect) is asserted
// against the persisted value.
//
// Coverage boundary: the empty-state MESSAGE alone and the deep-link-path
// Reset persistence live in sibling files (EquipmentItems.test.jsx
// "renders the empty state for a zero-match filter", shareUrl "Reset strips
// the URL filter params"). This file keeps the one unique end-to-end flow:
// a TYPED (store-seeded, no URL) zero-match filter -> empty state -> Reset
// restores the list AND persists the canonical defaults.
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
    default: vi.fn(() => <div data-testid="equipment-filter-form" />),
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

describe('EquipmentItems — genuine-zero-match empty state', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });
    });

    it('a typed zero-match filter renders the empty state; Reset restores the list and persists the defaults', () => {
        localStorageModule.__getMockStore().equipmentItemsFilter = { ...DEFAULT_EQUIPMENT_FILTER, name: 'zzz-no-match' };

        render(wrap(<EquipmentItems />));

        // Empty state with a working reset affordance — and NO items at all
        expect(screen.getByRole('status')).toHaveTextContent('No equipment items match your filters');
        expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
        expect(screen.queryByTestId('item-backpack')).not.toBeInTheDocument();
        expect(screen.queryByTestId('item-longsword')).not.toBeInTheDocument();

        // Reset: the list re-renders fully, the empty state is gone, and the
        // write-through (onFilterChange, not an effect) persisted the defaults
        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

        expect(screen.getByTestId('item-backpack')).toBeInTheDocument();
        expect(screen.getByTestId('item-longsword')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(localStorageModule.__getMockStore().equipmentItemsFilter).toEqual(DEFAULT_EQUIPMENT_FILTER);
    });
});