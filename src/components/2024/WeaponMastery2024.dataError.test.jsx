// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WeaponMastery2024 from './WeaponMastery2024';

// Regression (bug-data-fetch-error-state-remaining-lanes): a failed data
// fetch CRASHED this lane to the full-page ErrorBoundary (unguarded
// weaponsData.map on null). The lane must render a distinct error state.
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
// WeaponMastery2024.deepLinkScroll.test.jsx), so every render needs a Router.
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

    it('renders a distinct error state — and no lane content — when the fetch fails', () => {
        useWeaponMastery2024State.error = new Error('The operation was aborted.');

        // Pre-fix behavior: the unguarded weaponsData.map threw mid-render
        // and the ErrorBoundary replaced the whole page; the test would fail.
        renderWithRouter(<WeaponMastery2024 />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load weapon masteries');
        expect(alert).toHaveTextContent('Check your connection and try again.');
        expect(screen.queryByRole('heading', { name: 'Weapon Mastery' })).not.toBeInTheDocument();
        expect(document.querySelectorAll('.weapon-mastery-item')).toHaveLength(0);
    });

    // Regression: bug-print-state-notice-buttons-leak — the button renders
    // inside .state-message OUTSIDE any .card, so print.css's .card-scoped
    // hide rules never reached it; body .no-print (print.css) is the lock.
    it('"Try again" retries the data and is excluded from print output', () => {
        useWeaponMastery2024State.error = new Error('The operation was aborted.');

        renderWithRouter(<WeaponMastery2024 />);

        const button = screen.getByRole('button', { name: /try again/i });
        expect(button).toHaveClass('no-print');
        fireEvent.click(button);
        expect(useWeaponMastery2024State.retry).toHaveBeenCalledTimes(1);
    });

    // The error early return sits AFTER the loading branch — a loading render
    // (including the post-retry refetch, which has both flags set) must show
    // the loading state, never the error state.
    it('loading state wins over the error state (branch order)', () => {
        useWeaponMastery2024State.loading = true;
        useWeaponMastery2024State.error = new Error('The operation was aborted.');

        renderWithRouter(<WeaponMastery2024 />);

        expect(screen.getByText(/Loading weapon masteries/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});