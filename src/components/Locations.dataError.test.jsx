// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Locations from './Locations';

// Regression (deferred remainder of bug-data-fetch-failure-silent-empty-state):
// a failed data fetch CRASHED this lane (locationsData.map on null ->
// ErrorBoundary). The hook surfaces error/retry (dataServiceHooks.js); this
// lane now renders the distinct error state. Mutable-state mock mirrors the
// sibling Locations.test.jsx / Locations.imageFallback.test.jsx files.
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

    // The error state REPLACES the lane — no heading, no cards (the pre-fix
    // null.map crash must not occur). The retry button carries the no-print
    // utility class (bug-print-state-notice-buttons-leak): it renders inside
    // .state-message OUTSIDE any .card, so print.css's .card-scoped hide
    // rules never reached it; the class is the lock, the message text still
    // prints.
    it('renders a distinct error state with a no-print retry action and no lane content', () => {
        useLocationsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Locations />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load locations');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        expect(screen.queryByRole('heading', { name: 'Locations' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });

    it('Try again triggers the data retry', () => {
        useLocationsState.error = new Error('The operation was aborted.');

        renderWithRouter(<Locations />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useLocationsState.retry).toHaveBeenCalledTimes(1);
    });
});
