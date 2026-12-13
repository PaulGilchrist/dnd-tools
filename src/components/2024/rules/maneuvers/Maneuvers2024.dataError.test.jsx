// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Maneuvers2024 from './Maneuvers2024';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch rendered the misleading "No maneuvers found." — the lane blamed
// absence for a network failure. The error check now runs BEFORE the
// empty-data guard; genuinely empty data keeps that message.
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files.
const use2024ManeuversState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../../../data/dataService', () => ({
    use2024Maneuvers: vi.fn(() => use2024ManeuversState),
}));

vi.mock('../../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// The page renders Only2024ContentNotice, which reads the rule version from
// context. Mutable-state mock (Maneuvers2024.test.jsx pattern).
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

describe('Maneuvers2024 — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        use2024ManeuversState.data = null;
        use2024ManeuversState.loading = false;
        use2024ManeuversState.error = null;
        use2024ManeuversState.retry = vi.fn();
        mockRuleVersionState.ruleVersion = '5e';
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    // Regression (bug-data-fetch-error-state-remaining-lanes): the error state
    // must win over the empty-data guard — a failed fetch shows the distinct
    // error alert, never the misleading "No maneuvers found."
    it('renders the distinct error state (not the empty message) when the data fetch fails', () => {
        use2024ManeuversState.error = new Error('The operation was aborted.');

        renderWithRouter(<Maneuvers2024 />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load maneuvers');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        expect(screen.queryByText(/No maneuvers found/i)).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    // The inverse guard: with no error, genuinely empty data must KEEP the
    // "No maneuvers found." message and never surface the error state.
    it('keeps the empty message for genuinely empty data (no error)', () => {
        use2024ManeuversState.data = [];

        renderWithRouter(<Maneuvers2024 />);

        expect(screen.getByText(/No maneuvers found/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        use2024ManeuversState.error = new Error('The operation was aborted.');

        renderWithRouter(<Maneuvers2024 />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(use2024ManeuversState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a refetch in
    // flight (loading=true while the old error is still set, as post-retry)
    // must show loading, never the error state.
    it('does NOT render the error state during loading', () => {
        use2024ManeuversState.loading = true;
        use2024ManeuversState.error = new Error('The operation was aborted.');

        renderWithRouter(<Maneuvers2024 />);

        expect(screen.getByText(/Loading maneuvers/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        use2024ManeuversState.error = new Error('The operation was aborted.');

        renderWithRouter(<Maneuvers2024 />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});