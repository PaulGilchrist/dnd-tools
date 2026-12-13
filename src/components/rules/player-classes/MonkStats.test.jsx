// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonkStats from './MonkStats';

describe('MonkStats', () => {
    it('returns null when class_specific is not provided', () => {
        const { container } = render(<MonkStats class_specific={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays martial arts, ki points and unarmored movement when all are provided', () => {
        render(
            <MonkStats
                class_specific={{
                    martial_arts: { dice_count: 1, dice_value: 8 },
                    ki_points: 4,
                    unarmored_movement: 20,
                }}
            />
        );
        expect(screen.getByText(/Martial Arts/)).toBeInTheDocument();
        expect(screen.getByText(/1d8/)).toBeInTheDocument();
        expect(screen.getByText(/Ki Points/)).toBeInTheDocument();
        expect(screen.getByText(/4/)).toBeInTheDocument();
        expect(screen.getByText(/Unarmored Movement/)).toBeInTheDocument();
        expect(screen.getByText(/20/)).toBeInTheDocument();
    });

    it.each([
        [{}, /Martial Arts/],
        [{ ki_points: 0 }, /Ki Points/],
        [{ unarmored_movement: 0 }, /Unarmored Movement/],
    ])('does not display %s when the stat is missing or zero', (classSpecific, hiddenLabel) => {
        render(<MonkStats class_specific={classSpecific} />);
        expect(screen.queryByText(hiddenLabel)).not.toBeInTheDocument();
    });
});