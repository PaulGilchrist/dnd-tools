import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WildMagicSurge from './WildMagicSurge';
import { useWildMagicSurge } from '../../data/dataService';

vi.mock('../../data/dataService', () => ({
    useWildMagicSurge: vi.fn(),
}));

// The page renders Only5eContentNotice, which reads the rule version from context.
// Mutable-state mock (Only2024ContentNotice.test.jsx pattern): flip the object, then render fresh.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

const SURGES = [
    { range: '01-04', duration: '1 minute', effect: 'Roll on the surge table each turn.' },
    { range: '05-08', duration: '1 minute', effect: 'Friendly creature appears for 1 minute.' },
];

describe('WildMagicSurge', () => {
    beforeEach(() => {
        useWildMagicSurge.mockReturnValue({ data: SURGES, loading: false });
        mockRuleVersionState.ruleVersion = '5e';
    });

    it('shows a loading state', () => {
        useWildMagicSurge.mockReturnValue({ data: null, loading: true });
        render(<WildMagicSurge />);
        expect(screen.getByText(/Loading wild magic surges/)).toBeInTheDocument();
    });

    it('renders one row per surge', () => {
        const { container } = render(<WildMagicSurge />);
        expect(container.querySelectorAll('tbody tr')).toHaveLength(SURGES.length);
    });

    it('renders the three columns', () => {
        render(<WildMagicSurge />);
        expect(screen.getByText('d100')).toBeInTheDocument();
        expect(screen.getByText('Duration')).toBeInTheDocument();
        expect(screen.getByText('Effect')).toBeInTheDocument();
    });

    it('renders the roll ranges and effects', () => {
        render(<WildMagicSurge />);
        expect(screen.getByText('01-04')).toBeInTheDocument();
        expect(screen.getByText('Roll on the surge table each turn.')).toBeInTheDocument();
    });

    it('labels the table', () => {
        render(<WildMagicSurge />);
        expect(screen.getByText('Surge Table')).toBeInTheDocument();
    });

    it('shows an empty message when there is no data', () => {
        useWildMagicSurge.mockReturnValue({ data: [], loading: false });
        render(<WildMagicSurge />);
        expect(screen.getByText(/No wild magic surges found/)).toBeInTheDocument();
    });

    it('never prints undefined', () => {
        const { container } = render(<WildMagicSurge />);
        expect(container.textContent).not.toContain('undefined');
    });

    // The notice's classes-link variant renders a router Link, so these two
    // renders need a MemoryRouter wrapper (AbilityScores.test.jsx pattern).
    it('renders the 5e-content notice with a classes link when the rule version is 2024', () => {
        mockRuleVersionState.ruleVersion = '2024';
        render(
            <MemoryRouter>
                <WildMagicSurge />
            </MemoryRouter>
        );
        const notice = screen.getByTestId('only-5e-content-notice');
        expect(notice).toBeInTheDocument();
        const link = screen.getByRole('link', { name: 'Classes' });
        // Deep-links to the Sorcerer card (classes lane expands ?index= on arrival).
        expect(link).toHaveAttribute('href', '/rules/classes?index=sorcerer');
        expect(notice).toHaveTextContent('Sorcerer');
        expect(screen.getByText('01-04')).toBeInTheDocument();
    });

    it('renders no notice when the rule version is 5e', () => {
        render(
            <MemoryRouter>
                <WildMagicSurge />
            </MemoryRouter>
        );
        expect(screen.queryByTestId('only-5e-content-notice')).toBeNull();
        expect(screen.queryByRole('link')).toBeNull();
    });
});