// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Conditions from './Conditions';

// Regression (deferred remainder of bug-data-fetch-failure-silent-empty-state):
// a failed data fetch rendered the lane header with zero cards — a silent
// empty list that blamed absence for a network failure. The hook has carried
// error/retry since the fix; this lane now renders the distinct error state.
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files and
// Conditions.test.jsx. The RuleVersionContext mock is required because
// Conditions reads ruleVersion from context in its body (default context is
// null, so useRuleVersion throws without a provider/mock).
const useConditionsState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataService', () => ({
    useConditions: vi.fn(() => useConditionsState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => ({ ruleVersion: '5e' })),
}));

describe('Conditions — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useConditionsState.data = null;
        useConditionsState.loading = false;
        useConditionsState.error = null;
        useConditionsState.retry = vi.fn();
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    // Locks the one error render: distinct alert copy (not a silent empty
    // list — no lane header/cards), the retry action present, and the button
    // carrying no-print so it stays out of print output (regression lock for
    // bug-print-state-notice-buttons-leak: the button renders inside
    // .state-message OUTSIDE any .card, so print.css's card-scoped hide rules
    // never reached it).
    it('renders a distinct error state — alert copy, no lane header, no-print retry button', () => {
        useConditionsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Conditions />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load conditions');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        expect(screen.queryByRole('heading', { name: 'Conditions' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });

    it('Try again triggers the data retry', () => {
        useConditionsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Conditions />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useConditionsState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch, where a stale error is still set)
    // must never show the error state. Both flags set at once, so the branch
    // ordering is what keeps the alert away.
    it('does NOT render the error state while loading, even with a stale error set', () => {
        useConditionsState.loading = true;
        useConditionsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Conditions />);

        expect(screen.getByText('Loading conditions...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});