// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import WizardStats from './WizardStats';

describe('WizardStats', () => {
    it('renders nothing when class_specific is not provided', () => {
        const { container } = render(<WizardStats class_specific={null} />);
        expect(container.firstChild).toBeNull();
    });

    it.each([0, -1])('renders nothing when arcane_recovery_levels is %i', (levels) => {
        const { container } = render(<WizardStats class_specific={{ arcane_recovery_levels: levels }} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays the arcane recovery level count', () => {
        render(<WizardStats class_specific={{ arcane_recovery_levels: 2 }} />);
        expect(screen.getByText(/Arcane Recovery Levels/)).toBeInTheDocument();
        expect(screen.getByText('2')).toBeInTheDocument();
    });
});