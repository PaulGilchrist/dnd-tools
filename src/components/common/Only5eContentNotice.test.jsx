import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Only5eContentNotice from './Only5eContentNotice';

// Mutable-state context mock (Only2024ContentNotice.test.jsx pattern):
// the component reads useRuleVersion() on every render, so flipping the state
// object before a fresh render exercises both branches.
const mockRuleVersionState = { ruleVersion: '2024', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

describe('Only5eContentNotice', () => {
    beforeEach(() => {
        mockRuleVersionState.ruleVersion = '2024';
    });

    it('renders the 5e-content banner when the rule version is 2024', () => {
        render(<Only5eContentNotice />);
        const notice = screen.getByTestId('only-5e-content-notice');
        expect(notice).toBeInTheDocument();
        expect(notice).toHaveAttribute('role', 'status');
        expect(notice).toHaveClass('alert', 'alert-warning');
        expect(notice).toHaveTextContent('5e rules');
        expect(notice).toHaveTextContent('no 2024 counterpart');
    });

    it('renders nothing when the rule version is 5e', () => {
        mockRuleVersionState.ruleVersion = '5e';
        render(<Only5eContentNotice />);
        expect(screen.queryByTestId('only-5e-content-notice')).toBeNull();
        expect(screen.queryByText(/5e rules/)).toBeNull();
    });

    it('renders no link by default', () => {
        render(<Only5eContentNotice />);
        expect(screen.queryByRole('link')).toBeNull();
    });

    it('the classes-link variant deep-links to the Sorcerer card where the 2024 surge table lives', () => {
        render(
            <MemoryRouter>
                <Only5eContentNotice showClassesLink />
            </MemoryRouter>
        );
        const link = screen.getByRole('link', { name: 'Classes' });
        // Deep-link param: the classes lane expands ?index=<class index> on arrival
        // (PlayerClasses.deepLink.test.jsx); "sorcerer" is the data index in both
        // classes.json rosters. Locking the full href keeps the lane one expansion
        // away from the Wild Magic Sorcery major option instead of fully collapsed.
        expect(link).toHaveAttribute('href', '/rules/classes?index=sorcerer');
        expect(screen.getByTestId('only-5e-content-notice')).toHaveTextContent('Sorcerer');
        expect(screen.getByTestId('only-5e-content-notice')).toHaveTextContent('major options');
    });

    it('the classes-link variant still renders nothing under 5e', () => {
        mockRuleVersionState.ruleVersion = '5e';
        render(
            <MemoryRouter>
                <Only5eContentNotice showClassesLink />
            </MemoryRouter>
        );
        expect(screen.queryByTestId('only-5e-content-notice')).toBeNull();
        expect(screen.queryByRole('link')).toBeNull();
    });
});