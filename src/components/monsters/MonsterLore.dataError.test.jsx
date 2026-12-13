// @maintained-by-ai 2026-12-13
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

    const failAllFetches = () => {
        useMonstersState.error = new Error('The operation was aborted.');
        useMonsterTypesState.error = new Error('The operation was aborted.');
        useMonsterSubtypesState.error = new Error('The operation was aborted.');
    };

    const renderWithRouter = (component) =>
        render(
            <RuleVersionProvider>
                <MemoryRouter>{component}</MemoryRouter>
            </RuleVersionProvider>
        );

    it('replaces the silent empty lane with a distinct error state and retry', () => {
        failAllFetches();

        renderWithRouter(<MonsterLore />);

        // Pre-fix: the "Monster Lore" heading rendered with zero groups and
        // no feedback. The error state replaces the lane entirely.
        expect(screen.queryByRole('heading', { name: 'Monster Lore' })).not.toBeInTheDocument();
        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load monster lore');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    // A failure of ANY single dataset is a lane-level failure — the grouped
    // render needs all three (groupSubtypesByType).
    it('renders the error state when only ONE of the three fetches fails', () => {
        useMonsterSubtypesState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterLore />);

        expect(screen.getByRole('alert')).toHaveTextContent('Could not load monster lore');
    });

    it('Try again re-runs all three retries and is excluded from print', () => {
        failAllFetches();

        renderWithRouter(<MonsterLore />);

        const button = screen.getByRole('button', { name: /try again/i });
        fireEvent.click(button);
        expect(useMonstersState.retry).toHaveBeenCalledTimes(1);
        expect(useMonsterTypesState.retry).toHaveBeenCalledTimes(1);
        expect(useMonsterSubtypesState.retry).toHaveBeenCalledTimes(1);

        // Regression: bug-print-state-notice-buttons-leak — .state-message
        // sits OUTSIDE any .card, so print.css's .card-scoped hide rules
        // never reach it; the no-print utility class is the lock.
        expect(button).toHaveClass('no-print');
    });

    // The loading branch sits BEFORE the error early return — a loading render
    // (including a post-retry refetch that still carries the stale error) must
    // never flash the error state.
    it('renders loading, not the error state, while a refetch is in flight', () => {
        failAllFetches();
        useMonstersState.loading = true;

        renderWithRouter(<MonsterLore />);

        expect(screen.getByText('Loading monster lore...')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});