import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Locations from './Locations';

// Regression (deferred remainder of bug-data-fetch-failure-silent-empty-state):
// a failed data fetch CRASHED this lane (locationsData.map on null ->
// ErrorBoundary). The hook has carried error/retry since the fix; this lane
// now renders the distinct error state. Mutable-state mock mirrors the
// sibling *.dataError.test.jsx files and Locations.test.jsx.
const useLocationsState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../data/dataService', () => ({
    useLocations: vi.fn(() => useLocationsState),
}));

vi.mock('../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('Locations — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useLocationsState.data = null;
        useLocationsState.loading = false;
        useLocationsState.error = null;
        useLocationsState.retry = vi.fn();
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    it('renders a distinct error state when the data fetch fails', () => {
        useLocationsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Locations />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load locations');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the lane content or crash on a fetch failure', () => {
        useLocationsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Locations />);

        // The error state replaces the lane (same as loading) — no header,
        // no cards; the pre-fix null.map crash must not occur.
        expect(screen.queryByRole('heading', { name: 'Locations' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useLocationsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Locations />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useLocationsState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    it('does NOT render the error state during loading', () => {
        useLocationsState.loading = true;

        renderWithRouter(<Locations />);

        expect(screen.getByText('Loading locations...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useLocationsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Locations />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});