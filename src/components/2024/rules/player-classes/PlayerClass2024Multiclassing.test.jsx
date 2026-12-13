// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerClass2024Multiclassing from './PlayerClass2024Multiclassing';

describe('PlayerClass2024Multiclassing', () => {
    it('renders nothing when multiclassing data is not provided', () => {
        const { container } = render(<PlayerClass2024Multiclassing multiclassing={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders the heading, requirements, and both gained sections when all fields are present', () => {
        const multiclassing = {
            requirements: 'Strength 13 or Dexterity 13',
            core_traits_gained: 'Proficiencies in simple weapons',
            features_gained: 'Second Wind, Fighting Style',
        };
        render(<PlayerClass2024Multiclassing multiclassing={multiclassing} />);
        expect(screen.getByText('Multiclassing')).toBeInTheDocument();
        expect(screen.getByText(/Strength 13 or Dexterity 13/)).toBeInTheDocument();
        expect(screen.getByText(/Core Traits Gained:/)).toBeInTheDocument();
        expect(screen.getByText(/simple weapons/)).toBeInTheDocument();
        expect(screen.getByText(/Features Gained:/)).toBeInTheDocument();
        expect(screen.getByText(/Second Wind/)).toBeInTheDocument();
    });

    it('omits the gained sections when only requirements are provided', () => {
        const multiclassing = {
            requirements: 'Strength 13',
        };
        render(<PlayerClass2024Multiclassing multiclassing={multiclassing} />);
        expect(screen.getByText('Multiclassing')).toBeInTheDocument();
        expect(screen.getByText(/Strength 13/)).toBeInTheDocument();
        expect(screen.queryByText(/Core Traits Gained/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Features Gained/)).not.toBeInTheDocument();
    });
});