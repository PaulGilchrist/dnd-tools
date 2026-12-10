import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MagicItems from './MagicItems';

// Mutable state object so each test can set the fetch-failure shape. The
// error/retry fields mirror the real useDataCache return shape; tests that
// don't exercise the failure path leave error null (the lane renders normally).
const mockMagicItemsState = { data: null, loading: false, error: null, retry: vi.fn() };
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

// Regression: bug-data-fetch-failure-silent-empty-state — a failed magic-items
// data fetch rendered a SILENT empty list (filter form + 0 cards, no message,
// no affordance). The lane must show a distinct error state with a retry.
describe('MagicItems — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockMagicItemsState.data = null;
        mockMagicItemsState.loading = false;
        mockMagicItemsState.error = null;
        mockMagicItemsState.retry = vi.fn();
        mockGetLocalStorageItem.mockReturnValue(null);
    });

    const renderWithRouter = (component, initialEntries) =>
        render(<MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>);

    it('renders a distinct error state when the data fetch fails', () => {
        mockMagicItemsState.error = new Error('HTTP error! status: 404');

        renderWithRouter(<MagicItems />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load magic items');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the silent empty list on a fetch failure', () => {
        mockMagicItemsState.error = new Error('HTTP error! status: 404');

        renderWithRouter(<MagicItems />);

        // The pre-fix behavior: filter form + zero cards with no message at
        // all. The error state replaces the lane (same as the loading state).
        expect(screen.queryByTestId('filter-form-2024')).not.toBeInTheDocument();
        expect(screen.queryAllByTestId(/^magic-item-card-/)).toHaveLength(0);
    });

    it('Try again triggers the data retry', () => {
        mockMagicItemsState.error = new Error('HTTP error! status: 404');

        renderWithRouter(<MagicItems />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(mockMagicItemsState.retry).toHaveBeenCalledTimes(1);
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it and the interactive button
    // printed. The no-print utility class (print.css: body .no-print
    // { display: none }) is the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        mockMagicItemsState.error = new Error('HTTP error! status: 404');

        renderWithRouter(<MagicItems />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});