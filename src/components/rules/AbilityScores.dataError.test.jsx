import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AbilityScores from './AbilityScores';

// Regression (deferred remainder of bug-data-fetch-failure-silent-empty-state):
// a failed data fetch rendered the lane header with zero cards — a silent
// empty list that blamed absence for a network failure. The hook has carried
// error/retry since the fix; this lane now renders the distinct error state.
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files and
// AbilityScores.test.jsx.
const useAbilityScoresState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataService', () => ({
    useAbilityScores: vi.fn(() => useAbilityScoresState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// The page renders Only5eContentNotice, which reads the rule version from
// context. Mutable-state mock (AbilityScores.test.jsx pattern).
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

describe('AbilityScores — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useAbilityScoresState.data = null;
        useAbilityScoresState.loading = false;
        useAbilityScoresState.error = null;
        useAbilityScoresState.retry = vi.fn();
        mockRuleVersionState.ruleVersion = '5e';
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    it('renders a distinct error state when the data fetch fails', () => {
        useAbilityScoresState.error = new Error('The operation was aborted.');

        renderWithRouter(<AbilityScores />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load ability scores');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the lane content on a fetch failure', () => {
        useAbilityScoresState.error = new Error('The operation was aborted.');

        renderWithRouter(<AbilityScores />);

        // The error state replaces the lane (same as loading) — no header,
        // no cards; a failed fetch must not read as an empty score list.
        expect(screen.queryByRole('heading', { name: 'Ability Scores' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useAbilityScoresState.error = new Error('The operation was aborted.');

        renderWithRouter(<AbilityScores />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useAbilityScoresState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    it('does NOT render the error state during loading', () => {
        useAbilityScoresState.loading = true;

        renderWithRouter(<AbilityScores />);

        expect(screen.getByText('Loading ability scores...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useAbilityScoresState.error = new Error('The operation was aborted.');

        renderWithRouter(<AbilityScores />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});