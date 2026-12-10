import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import FightingStyles from './FightingStyles';
import { useFightingStyles } from '../../data/dataService';

vi.mock('../../data/dataService', () => ({
    useFightingStyles: vi.fn(),
}));

// The page renders Only5eContentNotice, which reads the rule version from context.
// Mutable-state mock (Only2024ContentNotice.test.jsx pattern): flip the object, then render fresh.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

const STYLES = [
    { name: 'Archery', description: '+2 to attack rolls with ranged weapons.' },
    { name: 'Defense', description: '+1 to AC while wearing armor.' },
];

describe('FightingStyles', () => {
    beforeEach(() => {
        useFightingStyles.mockReturnValue({ data: STYLES, loading: false });
        mockRuleVersionState.ruleVersion = '5e';
    });

    it('shows a loading state', () => {
        useFightingStyles.mockReturnValue({ data: null, loading: true });
        render(<FightingStyles />);
        expect(screen.getByText(/Loading fighting styles/)).toBeInTheDocument();
    });

    it('renders every style with its name and description', () => {
        render(<FightingStyles />);
        expect(screen.getByText('Archery')).toBeInTheDocument();
        expect(screen.getByText('+2 to attack rolls with ranged weapons.')).toBeInTheDocument();
        expect(screen.getByText('Defense')).toBeInTheDocument();
    });

    it('keys each entry on its name', () => {
        const { container } = render(<FightingStyles />);
        const ids = [...container.querySelectorAll('.fighting-style-item')].map((el) => el.id);
        expect(ids).toEqual(['Archery', 'Defense']);
    });

    it('shows an empty message when there is no data', () => {
        useFightingStyles.mockReturnValue({ data: [], loading: false });
        render(<FightingStyles />);
        expect(screen.getByText(/No fighting styles found/)).toBeInTheDocument();
    });

    it('shows an empty message when the data is not an array', () => {
        useFightingStyles.mockReturnValue({ data: null, loading: false });
        render(<FightingStyles />);
        expect(screen.getByText(/No fighting styles found/)).toBeInTheDocument();
    });

    it('never prints undefined', () => {
        const { container } = render(<FightingStyles />);
        expect(container.textContent).not.toContain('undefined');
    });

    it('renders the 5e-content notice when the rule version is 2024', () => {
        mockRuleVersionState.ruleVersion = '2024';
        render(<FightingStyles />);
        const notice = screen.getByTestId('only-5e-content-notice');
        expect(notice).toBeInTheDocument();
        expect(notice).toHaveTextContent('no 2024 counterpart');
        expect(screen.getByText('Archery')).toBeInTheDocument();
    });

    it('renders no notice when the rule version is 5e', () => {
        render(<FightingStyles />);
        expect(screen.queryByTestId('only-5e-content-notice')).toBeNull();
        expect(screen.getByText('Archery')).toBeInTheDocument();
    });
});