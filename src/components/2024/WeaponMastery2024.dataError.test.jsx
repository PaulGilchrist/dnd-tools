import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WeaponMastery2024 from './WeaponMastery2024';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch CRASHED this lane to the full-page ErrorBoundary (unguarded
// weaponsData.map on null). The hook has carried error/retry since the
// original fix; this lane now renders the distinct error state.
// Mutable-state mock mirrors the sibling *.dataError.test.jsx files.
const useWeaponMastery2024State = { data: null, loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataService', () => ({
    useWeaponMastery2024: vi.fn(() => useWeaponMastery2024State),
}));

// The page renders Only2024ContentNotice, which reads the rule version from
// context. Mutable-state mock (WeaponMastery2024.test.jsx pattern).
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

// The lane reads ?index= via useSearchParams (deep-link scroll effect — see
// WeaponMastery2024.deepLinkScroll.test.jsx), so every render needs a Router
// (WeaponMastery2024.test.jsx renderWithRouter pattern).
const renderWithRouter = (component) =>
    render(<MemoryRouter initialEntries={['/2024/rules/weapon-mastery']}>{component}</MemoryRouter>);

describe('WeaponMastery2024 — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useWeaponMastery2024State.data = null;
        useWeaponMastery2024State.loading = false;
        useWeaponMastery2024State.error = null;
        useWeaponMastery2024State.retry = vi.fn();
        mockRuleVersionState.ruleVersion = '5e';
    });

    it('renders a distinct error state when the data fetch fails', () => {
        useWeaponMastery2024State.error = new Error('The operation was aborted.');

        renderWithRouter(<WeaponMastery2024 />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load weapon masteries');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT crash and does NOT render lane content on a fetch failure', () => {
        useWeaponMastery2024State.error = new Error('The operation was aborted.');

        // Pre-fix behavior: the unguarded weaponsData.map threw
        // "Cannot read properties of null (reading 'map')" mid-render and the
        // ErrorBoundary replaced the whole page.
        renderWithRouter(<WeaponMastery2024 />);

        expect(screen.queryByRole('heading', { name: 'Weapon Mastery' })).not.toBeInTheDocument();
        expect(document.querySelectorAll('.weapon-mastery-item')).toHaveLength(0);
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useWeaponMastery2024State.error = new Error('The operation was aborted.');

        renderWithRouter(<WeaponMastery2024 />);

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useWeaponMastery2024State.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch) must never show the error state.
    it('does NOT render the error state during loading', () => {
        useWeaponMastery2024State.loading = true;

        renderWithRouter(<WeaponMastery2024 />);

        expect(screen.getByText(/Loading weapon masteries/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it. The no-print utility class is
    // the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useWeaponMastery2024State.error = new Error('The operation was aborted.');

        renderWithRouter(<WeaponMastery2024 />);

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});