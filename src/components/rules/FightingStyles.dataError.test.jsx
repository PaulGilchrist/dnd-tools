// @maintained-by-ai 2026-12-13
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

    it('renders a distinct error state on fetch failure — never the misleading empty message', () => {
        useFightingStylesState.error = new Error('The operation was aborted.');

        renderWithRouter(<FightingStyles />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load fighting styles');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        // Regression lock: the old silent-empty-state bug rendered "No fighting
        // styles found." on a failed fetch — the error lane must never do that.
        expect(screen.queryByText(/No fighting styles found/i)).not.toBeInTheDocument();
    });

    it('"Try again" retries the fetch and is marked no-print for print output', () => {
        useFightingStylesState.error = new Error('The operation was aborted.');

        renderWithRouter(<FightingStyles />);

        // Regression bug-print-state-notice-buttons-leak: the button sits inside
        // .state-message OUTSIDE any .card, so print.css's .card-scoped hide
        // rules never reached it — the no-print utility class is the lock.
        const button = screen.getByRole('button', { name: /try again/i });
        fireEvent.click(button);
        expect(useFightingStylesState.retry).toHaveBeenCalledTimes(1);
        expect(button).toHaveClass('no-print');
    });

    it('the loading branch wins over the error state (no alert while refetching)', () => {
        // The error early return sits AFTER the loading branch — a loading render
        // (including the post-retry refetch) must never show the error state.
        // NOTE: error is deliberately set here; a loading render without error
        // is the sibling FightingStyles.test.jsx "shows a loading state" case.
        useFightingStylesState.loading = true;
        useFightingStylesState.error = new Error('The operation was aborted.');

        renderWithRouter(<FightingStyles />);

        expect(screen.getByText(/Loading fighting styles/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
