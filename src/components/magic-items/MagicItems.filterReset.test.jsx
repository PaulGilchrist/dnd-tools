// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MagicItems from './MagicItems';

// In-form Reset control (2026-12-13 QA backlog): the magic-items lane renders
// the shared FilterResetControl as a child of MagicItems2024FilterForm, gated
// on NON-DEFAULT filter + results-present. Mock setup mirrors
// MagicItems.emptyState.test.jsx — with a CHILDREN-PASSING form mock so the
// control renders — and the click flow asserts the lane's REAL resetFilters
// closure + the change-save effect's persistence end-to-end.
const mockMagicItemsState = { data: [], loading: false };
const mockGetLocalStorageItem = vi.fn();
const mockSetLocalStorageItem = vi.fn();

vi.mock('../../data/dataServiceHooks', () => ({
    useMagicItems: vi.fn(() => mockMagicItemsState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides (MagicItems.emptyState.test.jsx
    // recipe): the REAL sanitizeFilter/keys flow through; only the storage
    // functions are replaced, delegating to the module-scope vi.fn instances.
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: (...args) => mockGetLocalStorageItem(...args),
        getLocalStorageList: (...args) => {
            const value = mockGetLocalStorageItem(...args);
            return Array.isArray(value) ? value : [];
        },
        setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
    };
});

vi.mock('../common/MagicItemCard', () => ({
    default: vi.fn(({ magicItem }) => (
        <div id={magicItem?.index} data-testid={`magic-item-card-${magicItem?.index}`}>
            <span>{magicItem?.name}</span>
        </div>
    )),
}));

vi.mock('../common/MagicItemSections', () => ({
    default: { ChargeSystem: vi.fn(() => null) },
}));

vi.mock('../adapters/magicItemAdapters', () => ({
    normalizeMagicItem: vi.fn((item) => item),
}));

// Children-passing form mock (the emptyState sibling's stub ignores children —
// this file needs the control to render inside the form slot).
vi.mock('../2024/magic-items/MagicItems2024FilterForm', () => ({
    default: vi.fn(({ children }) => <div data-testid="filter-form-2024">{children}</div>),
}));

const mockMagicItems = [
    { index: 'bag_of_holding', name: 'Bag of Holding', rarity: 'rare', type: 'Wondrous Item', requiresAttunement: false },
    { index: 'cloak_of_displacement', name: 'Cloak of Displacement', rarity: 'rare', type: 'Wondrous Item', requiresAttunement: true },
];

// Mirrors MagicItems.jsx's module-private defaultFilter (the canonical reset target).
const DEFAULT_MAGIC_ITEMS_FILTER = { bookmarked: 'All', attunement: 'All', name: '', rarity: 'All', type: 'All' };

const renderLane = () => render(<MemoryRouter><MagicItems /></MemoryRouter>);

const seedFilter = (overrides) => {
    mockGetLocalStorageItem.mockImplementation((key) => {
        if (key === 'magicItemsFilter') return { ...DEFAULT_MAGIC_ITEMS_FILTER, ...overrides };
        return null;
    });
};

describe('MagicItems — in-form Reset control (FilterResetControl)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockMagicItemsState.data = mockMagicItems;
        mockMagicItemsState.loading = false;
        mockGetLocalStorageItem.mockImplementation(() => null);
    });

    it('renders no control at defaults — the default state gains zero noise', () => {
        renderLane();

        expect(screen.getByTestId('magic-item-card-bag_of_holding')).toBeInTheDocument();
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders the control INSIDE the filter form when the filter is non-default and matches results', () => {
        seedFilter({ name: 'bag' });

        renderLane();

        const control = screen.getByTestId('filter-reset-control');
        expect(control).toBeInTheDocument();
        // Inside the lane's filter form (the children-passing form mock).
        expect(control.closest('[data-testid="filter-form-2024"]')).not.toBeNull();
    });

    it('clicking resets the filter to defaults, restores the full roster, and persists via the change-save effect', () => {
        seedFilter({ name: 'bag' });

        renderLane();
        expect(screen.queryByTestId('magic-item-card-cloak_of_displacement')).not.toBeInTheDocument();
        mockSetLocalStorageItem.mockClear(); // drop the mount-time seed write

        fireEvent.click(screen.getByTestId('filter-reset-control'));

        // The full roster re-renders and the change-save effect persisted the
        // canonical defaults under the lane's key.
        expect(screen.getByTestId('magic-item-card-bag_of_holding')).toBeInTheDocument();
        expect(screen.getByTestId('magic-item-card-cloak_of_displacement')).toBeInTheDocument();
        expect(mockSetLocalStorageItem).toHaveBeenCalledWith('magicItemsFilter', DEFAULT_MAGIC_ITEMS_FILTER);
        // The control disappears again at defaults.
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders no control on a zero-match — the EmptyFilterState Reset is the sole affordance', () => {
        seedFilter({ name: 'zzz-no-match' });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No magic items match your filters');
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
    });
});