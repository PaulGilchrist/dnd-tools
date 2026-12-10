import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MagicItems from './MagicItems';

// Genuine-zero-match empty state (2026-12-10 empty-state-parity backlog):
// the magic-items lane previously rendered a SILENT empty list. Mock setup
// mirrors MagicItems.test.jsx (the sibling lane-test recipe).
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
    // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
    // through; only the storage functions are replaced, delegating to the
    // module-scope vi.fn instances the tests drive (playbook recipe).
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: (...args) => mockGetLocalStorageItem(...args),
        // Delegates to the SAME mocked getLocalStorageItem so the tests'
        // mockReturnValue overrides flow through. Mirrors the real
        // implementation: array passthrough, wrong-type -> [].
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

vi.mock('../2024/magic-items/MagicItems2024FilterForm', () => ({
    default: vi.fn(() => <div data-testid="filter-form-2024" />),
}));

const mockMagicItems = [
    { index: 'bag_of_holding', name: 'Bag of Holding', rarity: 'rare', type: 'Wondrous Item', requiresAttunement: false },
    { index: 'cloak_of_displacement', name: 'Cloak of Displacement', rarity: 'rare', type: 'Wondrous Item', requiresAttunement: true },
];

// Mirrors MagicItems.jsx's module-private defaultFilter (the canonical reset target).
const DEFAULT_MAGIC_ITEMS_FILTER = { bookmarked: 'All', attunement: 'All', name: '', rarity: 'All', type: 'All' };

describe('MagicItems — genuine-zero-match empty state', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockMagicItemsState.data = mockMagicItems;
        mockMagicItemsState.loading = false;
        mockGetLocalStorageItem.mockReturnValue(null);
    });

    const renderLane = () => render(<MemoryRouter><MagicItems /></MemoryRouter>);

    it('renders the shared empty state (message + Reset) when a filter excludes everything', () => {
        mockGetLocalStorageItem.mockImplementation((key) => {
            if (key === 'magicItemsFilter') return { ...DEFAULT_MAGIC_ITEMS_FILTER, name: 'zzz-no-match' };
            return null;
        });

        renderLane();

        expect(screen.getByRole('status')).toHaveTextContent('No magic items match your filters');
        expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
        expect(screen.queryByTestId('magic-item-card-bag_of_holding')).not.toBeInTheDocument();
    });

    it('Reset restores the defaults, re-renders the list, and persists the reset', () => {
        mockGetLocalStorageItem.mockImplementation((key) => {
            if (key === 'magicItemsFilter') return { ...DEFAULT_MAGIC_ITEMS_FILTER, name: 'zzz-no-match' };
            return null;
        });

        renderLane();
        mockSetLocalStorageItem.mockClear(); // drop the mount-time seed write

        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

        // The list re-renders fully and the empty state is gone
        expect(screen.getByTestId('magic-item-card-bag_of_holding')).toBeInTheDocument();
        expect(screen.getByTestId('magic-item-card-cloak_of_displacement')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        // The change-save effect persisted the canonical defaults
        expect(mockSetLocalStorageItem).toHaveBeenCalledWith('magicItemsFilter', DEFAULT_MAGIC_ITEMS_FILTER);
    });

    it('renders no empty state when a filter matches items', () => {
        mockGetLocalStorageItem.mockImplementation((key) => {
            if (key === 'magicItemsFilter') return { ...DEFAULT_MAGIC_ITEMS_FILTER, name: 'bag' };
            return null;
        });

        renderLane();

        expect(screen.getByTestId('magic-item-card-bag_of_holding')).toBeInTheDocument();
        expect(screen.queryByTestId('magic-item-card-cloak_of_displacement')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
});