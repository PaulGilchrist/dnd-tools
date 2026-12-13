// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Races from './Races';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch rendered this lane SILENTLY EMPTY (header + description, zero cards
// — racesData?.map short-circuited on null with no feedback).
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files and
// Races.test.jsx.
const useVersionedDataState = { data: null, loading: false, error: null, retry: vi.fn() };
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

// importOriginal + spread: useVersionGatedDeepLinkTarget also imports
// getVersionedDataConfig from this module — a full replacement would leave
// that export undefined ("no export defined" crash).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
    const actual = await importOriginal();
    return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

// The sibling-version lookup in useVersionGatedDeepLinkTarget goes through
// the shared data cache; default resolves to [] (target found in neither
// version) so tests that don't exercise cross-version deep links are inert.
vi.mock('../../data/dataServiceCore', () => ({
    fetchAndCache: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// Spread ...actual and mock only FUNCTIONS: the real module works under
// jsdom (docs/test-setup-playbook.md: never mock constant modules with
// invented values — the Feats.test.jsx convention).
vi.mock('../../utils/localStorage', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: vi.fn(() => null),
        setLocalStorageItem: vi.fn(),
    };
});

describe('Races — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useVersionedDataState.data = null;
        useVersionedDataState.loading = false;
        useVersionedDataState.error = null;
        useVersionedDataState.retry = vi.fn();
        mockRuleVersionState.ruleVersion = '5e';
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    // Regression (bug-data-fetch-error-state-remaining-lanes): a failed fetch
    // used to render the lane SILENTLY EMPTY (header + description, zero
    // cards). The error state must show the alert AND replace that lane —
    // no page header left dangling above it.
    it('renders a distinct error state that replaces the silent empty lane', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<Races />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load races');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        expect(screen.queryByRole('heading', { name: 'Races' })).not.toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<Races />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useVersionedDataState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch, which fires while error is still
    // set) must never show the error state.
    it('does NOT render the error state while loading, even with an error set', () => {
        useVersionedDataState.loading = true;
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<Races />);

        expect(screen.getByText('Loading races...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<Races />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});