// @maintained-by-ai 2026-12-13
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

    it('renders the surge table: labelled, one row per surge, columns, ranges and effects', () => {
        const { container } = render(<WildMagicSurge />);
        expect(screen.getByText('Surge Table')).toBeInTheDocument();
        expect(container.querySelectorAll('tbody tr')).toHaveLength(SURGES.length);
        expect(screen.getByText('d100')).toBeInTheDocument();
        expect(screen.getByText('Duration')).toBeInTheDocument();
        expect(screen.getByText('Effect')).toBeInTheDocument();
        expect(screen.getByText('01-04')).toBeInTheDocument();
        expect(screen.getByText('Roll on the surge table each turn.')).toBeInTheDocument();
        expect(screen.getByText('Friendly creature appears for 1 minute.')).toBeInTheDocument();
    });

    it('shows an empty message when there is no data', () => {
        useWildMagicSurge.mockReturnValue({ data: [], loading: false });
        render(<WildMagicSurge />);
        expect(screen.getByText(/No wild magic surges found/)).toBeInTheDocument();
    });

    // The classes-link variant renders a router Link, so this render needs a
    // MemoryRouter wrapper (AbilityScores.test.jsx pattern). The href/text of
    // the notice itself is owned by Only5eContentNotice.test.jsx; here we only
    // verify the page wires the showClassesLink variant.
    it('renders the 5e-content notice with a classes link when the rule version is 2024', () => {
        mockRuleVersionState.ruleVersion = '2024';
        render(
            <MemoryRouter>
                <WildMagicSurge />
            </MemoryRouter>
        );
        expect(screen.getByTestId('only-5e-content-notice')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Classes' })).toBeInTheDocument();
        // The table still renders alongside the notice.
        expect(screen.getByText('01-04')).toBeInTheDocument();
    });

    it('renders no notice when the rule version is 5e', () => {
        render(<WildMagicSurge />);
        expect(screen.queryByTestId('only-5e-content-notice')).toBeNull();
        expect(screen.queryByRole('link')).toBeNull();
    });
});
