import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import FightingStyles from './FightingStyles';
import { useFightingStyles } from '../../data/dataService';

vi.mock('../../data/dataService', () => ({
    useFightingStyles: vi.fn(),
}));

const STYLES = [
    { name: 'Archery', description: '+2 to attack rolls with ranged weapons.' },
    { name: 'Defense', description: '+1 to AC while wearing armor.' },
];

describe('FightingStyles', () => {
    beforeEach(() => {
        useFightingStyles.mockReturnValue({ data: STYLES, loading: false });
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
});