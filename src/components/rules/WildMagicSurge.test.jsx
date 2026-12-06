import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import WildMagicSurge from './WildMagicSurge';
import { useWildMagicSurge } from '../../data/dataService';

vi.mock('../../data/dataService', () => ({
    useWildMagicSurge: vi.fn(),
}));

const SURGES = [
    { range: '01-04', duration: '1 minute', effect: 'Roll on the surge table each turn.' },
    { range: '05-08', duration: '1 minute', effect: 'Friendly creature appears for 1 minute.' },
];

describe('WildMagicSurge', () => {
    beforeEach(() => {
        useWildMagicSurge.mockReturnValue({ data: SURGES, loading: false });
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
});