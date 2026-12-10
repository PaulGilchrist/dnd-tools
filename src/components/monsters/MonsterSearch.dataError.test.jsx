import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Mutable state object so each test can set the fetch-failure shape. The
// error/retry fields mirror the real useDataCache return shape; tests that
// don't exercise the failure path leave error null (the lane renders normally).
const useMonstersState = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataServiceHooks', () => ({
    useMonsters: vi.fn(() => useMonstersState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../hooks/useMonsterFilter', async () => {
    const actual = await vi.importActual('../../hooks/useMonsterFilter');
    return {
        ...actual,
        useMonsterFilter: vi.fn(() => ({
            filter: { name: '', type: 'All', size: 'All' },
            updateFilter: vi.fn(),
            showMonster: vi.fn(() => true),
        })),
    };
});

vi.mock('../../hooks/useMonsterBookmarks', () => ({
    useMonsterBookmarks: vi.fn(() => ({
        updateMonstersWithBookmarks: vi.fn((monsters) => monsters || []),
        handleBookmarkChange: vi.fn(),
    })),
}));

vi.mock('../2024/monsters/Monster2024FilterForm', () => ({
    default: vi.fn(({ children }) => <div data-testid="filter-form">{children}</div>),
}));

vi.mock('../2024/monsters/Monster2024FilterControls', () => ({
    default: vi.fn(() => (
        <div data-testid="filter-controls">Filter Controls</div>
    )),
}));

vi.mock('../2024/monsters/Monster2024List', () => ({
    default: vi.fn(({ monsters }) => (
        <div data-testid="monster-list">
            MonsterList with {monsters.length} monsters
        </div>
    )),
}));

vi.mock('./Loading', () => ({
    default: vi.fn(() => <div data-testid="loading">Loading...</div>),
}));

import MonsterSearch from './MonsterSearch';

// Regression: bug-data-fetch-failure-silent-empty-state — a failed monster
// data fetch rendered a SILENT empty list (filter form + 0 cards, no message,
// no affordance). The lane must show a distinct error state with a retry.
describe('MonsterSearch — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useMonstersState.data = null;
        useMonstersState.loading = false;
        useMonstersState.error = null;
        useMonstersState.retry = vi.fn();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    const renderWithRouter = (component, initialEntries = ['/monsters']) =>
        render(
            <RuleVersionProvider>
                <MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>
            </RuleVersionProvider>
        );

    it('renders a distinct error state when the data fetch fails', () => {
        useMonstersState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterSearch />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load monsters');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the silent empty list on a fetch failure', () => {
        useMonstersState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterSearch />);

        // The pre-fix behavior: filter form + empty MonsterList with no
        // message at all. Neither the list nor the filter form may render —
        // the error state replaces the lane (same as the loading state).
        expect(screen.queryByTestId('monster-list')).not.toBeInTheDocument();
        expect(screen.queryByTestId('filter-form')).not.toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useMonstersState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterSearch />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useMonstersState.retry).toHaveBeenCalledTimes(1);
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it and the interactive button
    // printed. The no-print utility class (print.css: body .no-print
    // { display: none }) is the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useMonstersState.error = new Error('The operation was aborted.');

        renderWithRouter(<MonsterSearch />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});