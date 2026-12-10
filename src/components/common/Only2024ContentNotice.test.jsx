import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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
    });

    it('renders the 2024-only banner when the rule version is 5e', () => {
        render(<Only2024ContentNotice />);
        const notice = screen.getByTestId('only-2024-content-notice');
        expect(notice).toBeInTheDocument();
        expect(notice).toHaveClass('alert', 'alert-warning');
        expect(notice).toHaveTextContent('2024 rules');
        expect(notice).toHaveTextContent('no 5e equivalent');
    });

    it('renders nothing when the rule version is 2024', () => {
        mockRuleVersionState.ruleVersion = '2024';
        render(<Only2024ContentNotice />);
        expect(screen.queryByTestId('only-2024-content-notice')).toBeNull();
        expect(screen.queryByText(/2024 rules/)).toBeNull();
    });
});