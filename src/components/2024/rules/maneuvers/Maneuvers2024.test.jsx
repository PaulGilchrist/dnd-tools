import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Maneuvers2024 from './Maneuvers2024';
import { use2024Maneuvers } from '../../../../data/dataService';

vi.mock('../../../../data/dataService', () => ({
    use2024Maneuvers: vi.fn(),
}));

// The page renders Only2024ContentNotice, which reads the rule version from context.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

const MANEUVERS = [
    { name: 'Ambush', description: 'Stealth or Initiative.', actionType: 'skill_check' },
    { name: 'Parry', description: 'Reduce damage.', actionType: 'reaction' },
    { name: 'Trip Attack', description: 'KnProne.', actionType: 'attack_rider' },
    { name: 'Rally', description: 'Temp HP.', actionType: 'bonus_action' },
];

describe('Maneuvers2024', () => {
    beforeEach(() => {
        use2024Maneuvers.mockReturnValue({ data: MANEUVERS, loading: false });
    });

    it('shows a loading state', () => {
        use2024Maneuvers.mockReturnValue({ data: null, loading: true });
        render(<Maneuvers2024 />);
        expect(screen.getByText(/Loading maneuvers/)).toBeInTheDocument();
    });

    it('renders every maneuver', () => {
        render(<Maneuvers2024 />);
        MANEUVERS.forEach((maneuver) => {
            expect(screen.getByText(maneuver.name)).toBeInTheDocument();
        });
    });

    it('shows an empty message when there is no data', () => {
        use2024Maneuvers.mockReturnValue({ data: [], loading: false });
        render(<Maneuvers2024 />);
        expect(screen.getByText(/No maneuvers found/)).toBeInTheDocument();
    });

    it('filters by name', () => {
        render(<Maneuvers2024 />);
        fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'parry' } });
        expect(screen.getByText('Parry')).toBeInTheDocument();
        expect(screen.queryByText('Ambush')).toBeNull();
    });

    it('filters by action type', () => {
        render(<Maneuvers2024 />);
        fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'reaction' } });
        expect(screen.getByText('Parry')).toBeInTheDocument();
        expect(screen.queryByText('Ambush')).toBeNull();
    });

    it('shows a no-match message', () => {
        render(<Maneuvers2024 />);
        fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } });
        expect(screen.getByText(/No maneuvers match/)).toBeInTheDocument();
    });

    it('expands a card on click and collapses it on a second click', () => {
        render(<Maneuvers2024 />);
        const header = screen.getByText('Ambush').closest('.card-header');

        fireEvent.click(header);
        expect(screen.getByText(/Stealth or Initiative\./)).toBeInTheDocument();

        fireEvent.click(header);
        expect(screen.queryByText(/Stealth or Initiative\./)).toBeNull();
    });

    it('renders one card per maneuver with a unique id', () => {
        const { container } = render(<Maneuvers2024 />);
        const ids = [...container.querySelectorAll('.card')].map((card) => card.id);
        expect(ids).toHaveLength(MANEUVERS.length);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain('ambush');
    });
});