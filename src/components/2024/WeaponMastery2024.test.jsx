import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import WeaponMastery2024 from './WeaponMastery2024';

vi.mock('../../data/dataService', () => ({
    useWeaponMastery2024: vi.fn(),
}));

import { useWeaponMastery2024 } from '../../data/dataService';

describe('WeaponMastery2024', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('shows loading state when data is loading', () => {
        useWeaponMastery2024.mockReturnValue({ 
            data: null, 
            loading: true 
        });
        
        render(<WeaponMastery2024 />);
        expect(screen.getByText('Loading weapon masteries...')).toBeInTheDocument();
    });

    it('renders weapon list when data loads', () => {
        const weaponsData = [
            { name: 'Vex', description: 'When you hit a creature with this weapon...' },
            { name: 'Push', description: 'When you hit a creature with this weapon...' },
        ];
        
        useWeaponMastery2024.mockReturnValue({ 
            data: weaponsData, 
            loading: false 
        });
        
        render(<WeaponMastery2024 />);
        expect(screen.getByText('Vex')).toBeInTheDocument();
        expect(screen.getByText('Push')).toBeInTheDocument();
    });

    it('renders weapon descriptions', () => {
        const weaponsData = [
            { name: 'Vex', description: 'When you hit a creature with this weapon...' },
        ];
        
        useWeaponMastery2024.mockReturnValue({ 
            data: weaponsData, 
            loading: false 
        });
        
        render(<WeaponMastery2024 />);
        expect(screen.getByText('When you hit a creature with this weapon...')).toBeInTheDocument();
    });

    it('renders multiple weapons', () => {
        const weaponsData = [
            { name: 'Vex', description: 'Description 1' },
            { name: 'Push', description: 'Description 2' },
            { name: 'Slow', description: 'Description 3' },
        ];

        useWeaponMastery2024.mockReturnValue({ 
            data: weaponsData, 
            loading: false 
        });
        
        render(<WeaponMastery2024 />);
        const weaponItems = document.querySelectorAll('.weapon-mastery-item');
        expect(weaponItems).toHaveLength(3);
    });

    it('renders the page heading above the weapon list', () => {
        const weaponsData = [
            { name: 'Cleave', description: 'Description 1' },
            { name: 'Graze', description: 'Description 2' },
        ];

        useWeaponMastery2024.mockReturnValue({
            data: weaponsData,
            loading: false
        });

        render(<WeaponMastery2024 />);

        // Heading pattern locked to the sibling convention (Backgrounds2024 / Maneuvers2024):
        // h1.card-title inside .page-header, above the Cleave/Graze content.
        const heading = screen.getByRole('heading', { level: 1, name: 'Weapon Mastery' });
        expect(heading).toHaveClass('card-title');
        expect(heading.closest('.page-header')).not.toBeNull();

        const firstWeapon = document.querySelector('.weapon-mastery-item');
        expect(heading.compareDocumentPosition(firstWeapon)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});
