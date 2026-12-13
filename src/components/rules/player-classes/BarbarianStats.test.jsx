// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import BarbarianStats from './BarbarianStats';

describe('BarbarianStats', () => {
    it.each([
        ['null', null],
        ['undefined', undefined],
    ])('returns null when class_specific is %s', (name, classSpecific) => {
        const { container } = render(<BarbarianStats class_specific={classSpecific} />);
        expect(container.firstChild).toBeNull();
    });

    it.each([
        ['rage_count', 'Rage Count:', 2],
        ['rage_damage_bonus', 'Rage Damage Bonus:', 3],
        ['brutal_critical_dice', 'Brutal Critical Dice:', 1],
    ])('displays %s with its value when greater than 0', (field, label, value) => {
        const { container } = render(<BarbarianStats class_specific={{ [field]: value }} />);
        expect(screen.getByText(label)).toBeInTheDocument();
        // Value is rendered after the bold label separated by &nbsp; (U+00A0, matched by \s)
        expect(container.textContent).toMatch(new RegExp(`${label}\\s*${value}`));
    });

    it('displays all stats together with their values', () => {
        const { container } = render(
            <BarbarianStats
                class_specific={{
                    rage_count: 3,
                    rage_damage_bonus: 2,
                    brutal_critical_dice: 1,
                }}
            />
        );
        expect(screen.getByText('Rage Count:')).toBeInTheDocument();
        expect(screen.getByText('Rage Damage Bonus:')).toBeInTheDocument();
        expect(screen.getByText('Brutal Critical Dice:')).toBeInTheDocument();
        expect(container.textContent).toMatch(/Rage Count:\s*3/);
        expect(container.textContent).toMatch(/Rage Damage Bonus:\s*2/);
        expect(container.textContent).toMatch(/Brutal Critical Dice:\s*1/);
    });

    it('renders no stat rows when every count is 0', () => {
        const { container } = render(
            <BarbarianStats
                class_specific={{
                    rage_count: 0,
                    rage_damage_bonus: 0,
                    brutal_critical_dice: 0,
                }}
            />
        );
        expect(screen.queryByText(/Rage Count/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Rage Damage Bonus/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Brutal Critical Dice/)).not.toBeInTheDocument();
        expect(container.textContent).toBe('');
    });
});