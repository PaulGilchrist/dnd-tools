// @maintained-by-ai 2026-12-12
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

    it('replaces the page with a distinct error state and a no-print retry button', () => {
        use2024BackgroundsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Backgrounds2024 />);

        // Error replaces the lane — pre-fix the page header + description
        // rendered with zero cards and no feedback.
        expect(screen.queryByRole('heading', { name: 'Backgrounds' })).not.toBeInTheDocument();

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load backgrounds');
        expect(alert).toHaveTextContent('Check your connection and try again.');

        // Regression: bug-print-state-notice-buttons-leak — the button sits in
        // .state-message OUTSIDE any .card, so print.css's .card-scoped hide
        // rules never reached it; the no-print class is the lock.
        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });

    it('Try again triggers the data retry', () => {
        use2024BackgroundsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Backgrounds2024 />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(use2024BackgroundsState.retry).toHaveBeenCalledTimes(1);
    });

    // The loading branch sits BEFORE the error branch — a refetch already in
    // flight (e.g. post-retry) must show loading, never the stale error state.
    it('loading takes precedence over the error state', () => {
        use2024BackgroundsState.error = new Error('The operation was aborted.');
        use2024BackgroundsState.loading = true;

        renderWithRouter(<Backgrounds2024 />);

        expect(screen.getByText(/Loading backgrounds/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
