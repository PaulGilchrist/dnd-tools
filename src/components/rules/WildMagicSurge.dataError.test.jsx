// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WildMagicSurge from './WildMagicSurge';

// Regression (deferred remainder of bug-data-fetch-failure-silent-empty-state):
// a failed data fetch rendered the misleading "No wild magic surges found." —
// the lane blamed absence for a network failure. The hook has carried
// error/retry since the fix; this lane now renders the distinct error state.
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files.
const useWildMagicSurgeState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataService', () => ({
    useWildMagicSurge: vi.fn(() => useWildMagicSurgeState),
}));

// The page renders Only5eContentNotice (classes-link variant), which reads the
// rule version from context. Mutable-state mock (WildMagicSurge.test.jsx
// pattern); the MemoryRouter wrapper matches that file's link-variant renders.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

describe('WildMagicSurge — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useWildMagicSurgeState.data = null;
        useWildMagicSurgeState.loading = false;
        useWildMagicSurgeState.error = null;
        useWildMagicSurgeState.retry = vi.fn();
        mockRuleVersionState.ruleVersion = '5e';
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    it('renders a distinct error state — not the empty message or the surge table — when the data fetch fails', () => {
        useWildMagicSurgeState.error = new Error('The operation was aborted.');

        renderWithRouter(<WildMagicSurge />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load wild magic surges');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
        // Regression: the failure must not be blamed on absence.
        expect(screen.queryByText(/No wild magic surges found/i)).not.toBeInTheDocument();
        expect(screen.queryByText('Surge Table')).not.toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useWildMagicSurgeState.error = new Error('The operation was aborted.');

        renderWithRouter(<WildMagicSurge />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useWildMagicSurgeState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch, which re-renders while the previous
    // error is still held) must never show the error state. Setting both flags
    // is what actually pins the branch order.
    it('loading takes precedence over a held error (post-retry refetch)', () => {
        useWildMagicSurgeState.loading = true;
        useWildMagicSurgeState.error = new Error('The operation was aborted.');

        renderWithRouter(<WildMagicSurge />);

        expect(screen.getByText(/Loading wild magic surges/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useWildMagicSurgeState.error = new Error('The operation was aborted.');

        renderWithRouter(<WildMagicSurge />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});