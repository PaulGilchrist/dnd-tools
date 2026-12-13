// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PaladinStats from './PaladinStats';

describe('PaladinStats', () => {
    it('returns null when class_specific is not provided', () => {
        const { container } = render(<PaladinStats class_specific={null} />);
        expect(container.firstChild).toBeNull();
    });

    it.each([0, -1])('returns null when aura_range is %s', (aura_range) => {
        const { container } = render(<PaladinStats class_specific={{ aura_range }} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays the aura range label and value', () => {
        render(<PaladinStats class_specific={{ aura_range: 10 }} />);
        expect(screen.getByText(/Aura Range/)).toBeInTheDocument();
        expect(screen.getByText('10')).toBeInTheDocument();
    });
});