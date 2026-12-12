import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Only2024ContentNotice from './Only2024ContentNotice';

// Mutable-state context mock (ErrorBoundary.test.jsx / NavTop.test.jsx pattern):
// the component reads useRuleVersion() on every render, so flipping the state
// object before a fresh render exercises both branches.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

describe('Only2024ContentNotice', () => {
    beforeEach(() => {
        mockRuleVersionState.ruleVersion = '5e';
        mockRuleVersionState.setRuleVersion.mockClear();
    });

    it('renders the 2024-only banner when the rule version is 5e', () => {
        render(<Only2024ContentNotice />);
        const notice = screen.getByTestId('only-2024-content-notice');
        expect(notice).toBeInTheDocument();
        expect(notice).toHaveClass('alert', 'alert-warning');
        expect(notice).toHaveTextContent('2024 rules');
        expect(notice).toHaveTextContent('no 5e equivalent');
    });

    // Parity with VersionGatedContentNotice's switch affordance: these routes
    // render under either version, so the banner offers a one-click switch
    // through the same RuleVersionContext setter the nav toggle uses.
    it('renders a one-click switch-to-2024 action that sets the rule version', () => {
        render(<Only2024ContentNotice />);
        const button = screen.getByTestId('only-2024-switch');
        expect(button).toHaveTextContent('Switch to 2024');
        expect(button).toHaveClass('btn', 'btn-sm', 'btn-outline-primary', 'only-2024-switch-button');
        // Print exclusion mirrors the sibling's regression lock
        // (bug-print-state-notice-buttons-leak): the alert sits outside any
        // .card, so print.css's card-scoped hide rules never reach it.
        expect(button).toHaveClass('no-print');

        fireEvent.click(button);
        expect(mockRuleVersionState.setRuleVersion).toHaveBeenCalledTimes(1);
        expect(mockRuleVersionState.setRuleVersion).toHaveBeenCalledWith('2024');
    });

    it('renders nothing when the rule version is 2024', () => {
        mockRuleVersionState.ruleVersion = '2024';
        render(<Only2024ContentNotice />);
        expect(screen.queryByTestId('only-2024-content-notice')).toBeNull();
        expect(screen.queryByTestId('only-2024-switch')).toBeNull();
        expect(screen.queryByText(/2024 rules/)).toBeNull();
    });
});