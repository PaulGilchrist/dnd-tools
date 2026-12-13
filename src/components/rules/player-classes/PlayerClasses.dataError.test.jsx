// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PlayerClasses from './PlayerClasses';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch rendered this lane SILENTLY EMPTY (header + description, zero cards
// — playerClassesData?.map short-circuited on null with no feedback).
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files and
// PlayerClasses.deepLink.test.jsx (a full-replacement mock is safe here: the
// lane imports no useVersionGatedDeepLinkTarget sibling lookup).
const useVersionedDataState = { data: null, loading: false, error: null, retry: vi.fn() };
const useRuleVersionState = { ruleVersion: '5e' };

vi.mock('../../../hooks/useVersionedData', () => ({
    useVersionedData: vi.fn(() => useVersionedDataState),
}));

vi.mock('../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => useRuleVersionState),
}));

vi.mock('../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

describe('PlayerClasses — data fetch failure', () => {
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

    // Regression (bug-data-fetch-error-state-remaining-lanes): a failed fetch
    // rendered the lane SILENTLY EMPTY (header + description, zero cards). The
    // error state must REPLACE the lane, with distinct copy and a retry action.
    it('replaces the lane with a distinct error state on fetch failure (no silent empty list)', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<PlayerClasses />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load player classes');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        // Pre-fix: page header + description rendered with zero cards and no
        // feedback. The error state replaces the lane (same as loading).
        expect(screen.queryByRole('heading', { name: 'Classes' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<PlayerClasses />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useVersionedDataState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    // Error is set alongside loading to actually pin the branch order: with
    // error=null the test would pass even if the error check moved first.
    it('does NOT render the error state during loading', () => {
        useVersionedDataState.loading = true;
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<PlayerClasses />);

        expect(screen.getByText('Loading player classes...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useVersionedDataState.error = new Error('The operation was aborted.');

        renderWithRouter(<PlayerClasses />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});