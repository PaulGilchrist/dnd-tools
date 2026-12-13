// @maintained-by-ai 2026-12-12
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

    // Consolidates three locks on the one error render: distinct alert copy
    // (bug-data-fetch-failure-silent-empty-state), the lane header being
    // replaced rather than left empty, and the Try again button carrying
    // no-print (bug-print-state-notice-buttons-leak — the button sits inside
    // .state-message outside any .card, so print.css's .card-scoped hide
    // rules never reached it; the message text still prints).
    it('renders a distinct error state — alert copy, no lane header, no-print retry button', () => {
        useAbilityScoresState.error = new Error('The operation was aborted.');

        renderWithRouter(<AbilityScores />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load ability scores');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        // A failed fetch must not read as an empty score list — no header, no cards.
        expect(screen.queryByRole('heading', { name: 'Ability Scores' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });

    it('Try again triggers the data retry', () => {
        useAbilityScoresState.error = new Error('The operation was aborted.');

        renderWithRouter(<AbilityScores />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useAbilityScoresState.retry).toHaveBeenCalledTimes(1);
    });

    // The loading branch sits BEFORE the error branch, so a loading render
    // (including a post-retry refetch with a stale error still set) must
    // never show the error state. Set BOTH flags: with error null the test
    // would pass even if the branches were reordered.
    it('does NOT render the error state during loading, even with a stale error', () => {
        useAbilityScoresState.loading = true;
        useAbilityScoresState.error = new Error('The operation was aborted.');

        renderWithRouter(<AbilityScores />);

        expect(screen.getByText('Loading ability scores...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});