import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Backgrounds2024 from './Backgrounds2024';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch rendered this lane SILENTLY EMPTY (page header + notice, zero cards
// — the backgroundsData && guard short-circuited on null with no feedback).
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files.
const use2024BackgroundsState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../../data/dataService', () => ({
    use2024Backgrounds: vi.fn(() => use2024BackgroundsState),
}));

vi.mock('../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// The page renders Only2024ContentNotice, which reads the rule version from
// context. Mutable-state mock (Backgrounds2024.test.jsx pattern).
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

describe('Backgrounds2024 — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        use2024BackgroundsState.data = null;
        use2024BackgroundsState.loading = false;
        use2024BackgroundsState.error = null;
        use2024BackgroundsState.retry = vi.fn();
        mockRuleVersionState.ruleVersion = '5e';
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    it('renders a distinct error state when the data fetch fails', () => {
        use2024BackgroundsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Backgrounds2024 />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load backgrounds');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the silent empty lane on a fetch failure', () => {
        use2024BackgroundsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Backgrounds2024 />);

        // Pre-fix: page header + description rendered with zero cards and no
        // feedback. The error state replaces the lane (same as loading).
        expect(screen.queryByRole('heading', { name: 'Backgrounds' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        use2024BackgroundsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Backgrounds2024 />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(use2024BackgroundsState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    it('does NOT render the error state during loading', () => {
        use2024BackgroundsState.loading = true;

        renderWithRouter(<Backgrounds2024 />);

        expect(screen.getByText(/Loading backgrounds/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        use2024BackgroundsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Backgrounds2024 />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});