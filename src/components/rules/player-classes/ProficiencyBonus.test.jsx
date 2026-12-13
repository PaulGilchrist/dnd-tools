// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ProficiencyBonus from './ProficiencyBonus';

describe('ProficiencyBonus', () => {
    it('returns null when prof_bonus is undefined', () => {
        const { container } = render(<ProficiencyBonus prof_bonus={undefined} />);
        expect(container.firstChild).toBeNull();
    });

    it.each([2, 3, 4])('displays proficiency bonus of %i', (bonus) => {
        render(<ProficiencyBonus prof_bonus={bonus} />);
        expect(screen.getByText(/Proficiency Bonus/)).toBeInTheDocument();
        expect(screen.getByText(new RegExp(`${bonus}`))).toBeInTheDocument();
    });
});