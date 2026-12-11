import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GeneralRules from './Rules';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch rendered the misleading "No rules found." — RulesSearch's empty-data
// guard conflated a failed fetch with genuinely empty data. The lane's hook
// consumer (Rules.jsx) now renders the distinct error state BEFORE
// RulesSearch ever mounts. Mutable-state mock mirrors the sibling
// *.dataError.test.jsx files.
const useRulesState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataService', () => ({
    useRules: vi.fn(() => useRulesState),
}));

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => ({ ruleVersion: '5e' })),
}));

describe('GeneralRules — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useRulesState.data = null;
        useRulesState.loading = false;
        useRulesState.error = null;
        useRulesState.retry = vi.fn();
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    it('renders a distinct error state when the data fetch fails', () => {
        useRulesState.error = new Error('The operation was aborted.');

        renderWithRouter(<GeneralRules />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load rules');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the misleading empty message or lane chrome on a fetch failure', () => {
        useRulesState.error = new Error('The operation was aborted.');

        renderWithRouter(<GeneralRules />);

        // Pre-fix: the page header + RulesSearch rendered with rules=null,
        // showing "No rules found." — absence blamed for a network failure.
        expect(screen.queryByText(/No rules found/i)).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'General Rules' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useRulesState.error = new Error('The operation was aborted.');

        renderWithRouter(<GeneralRules />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useRulesState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    it('does NOT render the error state during loading', () => {
        useRulesState.loading = true;

        renderWithRouter(<GeneralRules />);

        expect(screen.getByText(/Loading rules/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useRulesState.error = new Error('The operation was aborted.');

        renderWithRouter(<GeneralRules />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});