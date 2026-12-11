import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';
import MonsterLore from './MonsterLore';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch rendered this lane SILENTLY EMPTY (heading only, no feedback). The
// lane fetches THREE datasets; a failure of ANY is a lane-level failure.
// Mutable-state mocks mirror the sibling *.dataError.test.jsx files and
// MonsterLore.test.jsx.
const useMonstersState = { data: null, loading: false, error: null, retry: vi.fn() };
const useMonsterTypesState = { data: null, loading: false, error: null, retry: vi.fn() };
const useMonsterSubtypesState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataService', () => ({
    getBaseUrl: vi.fn(() => ''),
    useMonsters: vi.fn(() => useMonstersState),
    useMonsterTypes: vi.fn(() => useMonsterTypesState),
    useMonsterSubtypes: vi.fn(() => useMonsterSubtypesState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('MonsterLore — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        for (const state of [useMonstersState, useMonsterTypesState, useMonsterSubtypesState]) {
            state.data = null;
            state.loading = false;
            state.error = null;
            state.retry = vi.fn();
        }
    });

    const renderWithRouter = (component) =>
        render(
            <RuleVersionProvider>
                <MemoryRouter>{component}</MemoryRouter>
            </RuleVersionProvider>
        );

    it('renders a distinct error state when the data fetch fails', () => {
        useMonstersState.error = new Error('The operation was aborted.');
        useMonsterTypesState.error = new Error('The operation was aborted.');
        useMonsterSubtypesState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterLore />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load monster lore');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    // A failure of ANY single dataset is a lane-level failure — the grouped
    // render needs all three (groupSubtypesByType).
    it('renders the error state when only ONE of the three fetches fails', () => {
        useMonsterSubtypesState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterLore />);

        expect(screen.getByRole('alert')).toHaveTextContent('Could not load monster lore');
    });

    it('does NOT render the silent empty lane on a fetch failure', () => {
        useMonstersState.error = new Error('The operation was aborted.');
        useMonsterTypesState.error = new Error('The operation was aborted.');
        useMonsterSubtypesState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterLore />);

        // Pre-fix: the "Monster Lore" heading rendered with zero groups and
        // no feedback. The error state replaces the lane.
        expect(screen.queryByRole('heading', { name: 'Monster Lore' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again re-runs all three data retries', () => {
        useMonstersState.error = new Error('The operation was aborted.');
        useMonsterTypesState.error = new Error('The operation was aborted.');
        useMonsterSubtypesState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterLore />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useMonstersState.retry).toHaveBeenCalledTimes(1);
        expect(useMonsterTypesState.retry).toHaveBeenCalledTimes(1);
        expect(useMonsterSubtypesState.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    it('does NOT render the error state during loading', () => {
        useMonstersState.loading = true;

        renderWithRouter(<MonsterLore />);

        expect(screen.getByText('Loading monster lore...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useMonstersState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterLore />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});