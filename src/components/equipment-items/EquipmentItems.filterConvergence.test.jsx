import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EquipmentItems from './EquipmentItems';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Corrupted-filter convergence (bug-corrupt-filter-no-mount-rewrite-write-through-lanes):
// sanitizeFilter repairs wrong-typed saved values in memory, but this lane persists
// filters through the filter form's write-through handler — the mount-time effect is
// the ONLY path that can rewrite a repaired filter back to storage. Pre-fix the
// effect wrote only when nothing was saved or the bookmarked value changed, so a
// repaired filter never converged and the corrupt key persisted across reloads.
// Mock setup mirrors EquipmentItems.emptyState.test.jsx (closest sibling: same
// store-backed storage mock, same explicit write-through persistence); the filter
// form mock keeps the main test file's change-button pattern for the
// compare-before-write (no double-write) lock.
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
    default: vi.fn(({ filter, setFilter, onFilterChange }) => (
        <div data-testid="equipment-filter-form">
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
        </div>
    )),
}));

vi.mock('./WeaponPropertyDescription', () => ({
    default: vi.fn(() => <div data-testid="weapon-property-description" />),
}));

vi.mock('./EquipmentItemList', () => ({
    default: vi.fn(({ filteredItems }) => (
        <div data-testid="equipment-item-list">
            <div data-testid="filtered-item-count">{filteredItems.length}</div>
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
const { setLocalStorageItem, LOCAL_STORAGE_KEYS } = localStorageModule;
const { scrollIntoView } = vi.mocked(await import('../../data/utils'));

const mockEquipment = [
    { index: 'backpack', name: 'Backpack', equipment_category: 'Adventuring Gear', cost: { quantity: 2, unit: 'gp' }, weight: 5 },
    { index: 'longsword', name: 'Longsword', equipment_category: 'Weapon', weapon_category: 'Martial', weapon_range: 'Melee', cost: { quantity: 15, unit: 'gp' }, weight: 3 },
];

// Mirrors EquipmentItems.jsx's module-private DEFAULT_EQUIPMENT_FILTER.
const DEFAULT_EQUIPMENT_FILTER = { category: 'All', bookmarked: 'All', name: '', property: 'All', range: 'All' };

const wrap = (ui, initialEntries) => (
    <RuleVersionProvider>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </RuleVersionProvider>
);

const filterWrites = () =>
    setLocalStorageItem.mock.calls.filter(([key]) => key === LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER);

describe('EquipmentItems — corrupted-filter convergence on mount', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });
    });

    // The bug's exact repro value: wrong-typed name (number) + range (array) and
    // a null category. sanitizeFilter repairs all three in memory; the mount-time
    // effect must rewrite the cleaned filter so storage converges with the UI
    // after ONE load (the effect-persist lanes' contract). Pre-fix: no rewrite —
    // the corrupt key persisted and re-warned on every reload.
    it('rewrites a wrong-typed saved filter to the cleaned defaults on mount', async () => {
        localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = {
            category: null, bookmarked: 'All', name: 123, property: 'All', range: ['x', 'y'],
        };

        render(wrap(<EquipmentItems />));

        // In-memory repair: the lane renders with default filters, not a crash
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('2'));
        // Storage converged: the corrupt value is gone, replaced by the cleaned filter
        await waitFor(() =>
            expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER])
                .toEqual(DEFAULT_EQUIPMENT_FILTER)
        );
    });

    // Backlog 2026-12-10 (run 11): the convergence write sat in the deep-link
    // effect's ELSE branch, so a cold ?index= visit never seeded/repaired the
    // key (asymmetric with Feats.jsx's unconditional seed). Hoisted out of the
    // branch — deep-link mounts converge too. The live run-11 repro value:
    // wrong-typed category (number) + name (object) plus the legacy 'Bookmarked'
    // vocabulary value.
    it('rewrites a corrupt saved filter on a ?index= deep-link mount', async () => {
        localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = {
            category: 123, name: { a: 1 }, bookmarked: 'Bookmarked',
        };

        render(wrap(<EquipmentItems />, ['/equipment-items?index=longsword']));

        // The deep-link branch ran — the branch that used to SKIP the write…
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('longsword'));
        // …and storage still converged: clean defaults, legacy 'Bookmarked'
        // normalized to 'true', missing property/range fields added.
        await waitFor(() =>
            expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER])
                .toEqual({ ...DEFAULT_EQUIPMENT_FILTER, bookmarked: 'true' })
        );
    });

    it('drops stale keys sanitizeFilter removed, converging storage with the UI', async () => {
        // A saved filter carrying a key from a removed field: the cleaned
        // in-memory filter has one fewer key — the rewrite must drop the stale
        // key, exactly like the effect-persist lanes' unconditional mount write.
        localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = {
            ...DEFAULT_EQUIPMENT_FILTER, environment: 'Underground',
        };

        render(wrap(<EquipmentItems />));

        await waitFor(() =>
            expect(localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER])
                .toEqual(DEFAULT_EQUIPMENT_FILTER)
        );
    });

    it('does NOT rewrite an already-clean saved filter — compare-before-write is idempotent', () => {
        localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = { ...DEFAULT_EQUIPMENT_FILTER };

        render(wrap(<EquipmentItems />));

        expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('2');
        expect(filterWrites()).toHaveLength(0);
    });

    // Non-destructive parity under the deep link: a saved type-correct but
    // NON-default clean filter survives a ?index= mount untouched
    // (compare-before-write still gates the hoisted write).
    it('does NOT overwrite a clean non-default saved filter on a ?index= deep-link mount', async () => {
        localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = {
            category: 'Weapon', bookmarked: 'All', name: '', property: 'All', range: 'All',
        };

        render(wrap(<EquipmentItems />, ['/equipment-items?index=longsword']));

        // Only the Weapon matches; the deep link still resolves + scrolls.
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('longsword'));
        expect(filterWrites()).toHaveLength(0);
    });

    it('a user filter change writes through exactly once — the effect does not double-write', async () => {
        localStorageModule.__getMockStore()[LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER] = { ...DEFAULT_EQUIPMENT_FILTER };

        render(wrap(<EquipmentItems />));
        setLocalStorageItem.mockClear(); // drop any mount-time write

        fireEvent.click(screen.getByTestId('filter-category'));

        // The handler's write-through persists the change; the re-run mount
        // effect sees saved === filter and must NOT write again (no write loop).
        await waitFor(() => expect(screen.getByTestId('filtered-item-count')).toHaveTextContent('1'));
        expect(filterWrites()).toHaveLength(1);
        expect(filterWrites()[0][1]).toEqual({ ...DEFAULT_EQUIPMENT_FILTER, category: 'Weapon' });
    });
});