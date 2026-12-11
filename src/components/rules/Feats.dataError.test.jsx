import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Feats from './Feats';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch rendered this lane SILENTLY EMPTY (header + description, zero cards
// — the lane ignored the hook's error; its empty-state gating fix prevented
// false filter-blame but left no fetch-failure surface).
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files and
// Feats.test.jsx.
const useVersionedDataState = { data: null, loading: false, error: null, retry: vi.fn() };
const useRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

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
    useRuleVersion: vi.fn(() => useRuleVersionState),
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

describe('Feats — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useRuleVersionState.ruleVersion = '5e';
        useVersionedDataState.data = null;
        useVersionedDataState.loading = false;
        useVersionedDataState.error = null;
        useVersionedDataState.retry = vi.fn();
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    it('renders a distinct error state when the data fetch fails', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<Feats />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load feats');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the silent empty lane or blame the filters on a fetch failure', () => {
        // 2024 exercises the filter UI + EmptyFilterState gating — a failed
        // fetch must never reach either.
        useRuleVersionState.ruleVersion = '2024';
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<Feats />);

        // Pre-fix: page header + description rendered with zero cards and no
        // feedback under EITHER version. The error state replaces the lane.
        expect(screen.queryByRole('heading', { name: 'Feats' })).not.toBeInTheDocument();
        expect(screen.queryByText(/match your filters/i)).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<Feats />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useVersionedDataState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    it('does NOT render the error state during loading', () => {
        useVersionedDataState.loading = true;

        renderWithRouter(<Feats />);

        expect(screen.getByText('Loading feats...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<Feats />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});