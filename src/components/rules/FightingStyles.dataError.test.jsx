import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FightingStyles from './FightingStyles';

// Regression (deferred remainder of bug-data-fetch-failure-silent-empty-state):
// a failed data fetch rendered the misleading "No fighting styles found." —
// the lane blamed absence for a network failure. The hook has carried
// error/retry since the fix; this lane now renders the distinct error state.
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files.
const useFightingStylesState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataService', () => ({
    useFightingStyles: vi.fn(() => useFightingStylesState),
}));

// The page renders Only5eContentNotice, which reads the rule version from
// context. Mutable-state mock (FightingStyles.test.jsx pattern).
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

// The lane reads ?index= via useSearchParams (deep-link scroll effect — see
// FightingStyles.deepLinkScroll.test.jsx), so every render needs a Router
// (FightingStyles.test.jsx renderWithRouter pattern).
const renderWithRouter = (component) =>
    render(<MemoryRouter initialEntries={['/rules/fighting-styles']}>{component}</MemoryRouter>);

describe('FightingStyles — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useFightingStylesState.data = null;
        useFightingStylesState.loading = false;
        useFightingStylesState.error = null;
        useFightingStylesState.retry = vi.fn();
        mockRuleVersionState.ruleVersion = '5e';
    });

    it('renders a distinct error state when the data fetch fails', () => {
        useFightingStylesState.error = new Error('The operation was aborted.');

        renderWithRouter(<FightingStyles />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load fighting styles');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the misleading empty message on a fetch failure', () => {
        useFightingStylesState.error = new Error('The operation was aborted.');

        renderWithRouter(<FightingStyles />);

        expect(screen.queryByText(/No fighting styles found/i)).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useFightingStylesState.error = new Error('The operation was aborted.');

        renderWithRouter(<FightingStyles />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useFightingStylesState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    it('does NOT render the error state during loading', () => {
        useFightingStylesState.loading = true;

        renderWithRouter(<FightingStyles />);

        expect(screen.getByText(/Loading fighting styles/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useFightingStylesState.error = new Error('The operation was aborted.');

        renderWithRouter(<FightingStyles />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});