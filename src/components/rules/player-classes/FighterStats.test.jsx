// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import FighterStats from './FighterStats';

describe('FighterStats', () => {
    it('returns null when class_specific is not provided', () => {
        const { container } = render(<FighterStats class_specific={null} />);
        expect(container.firstChild).toBeNull();
    });

    it.each([
        ['action_surges', 'Action Surges:', 2],
        ['indomitable_uses', 'Indomitable Uses:', 3],
        ['extra_attacks', 'Extra Attacks:', 2],
    ])('displays %s with its value when greater than 0', (field, label, value) => {
        const { container } = render(<FighterStats class_specific={{ [field]: value }} />);
        expect(screen.getByText(label)).toBeInTheDocument();
        // Value is rendered after the bold label separated by &nbsp; (U+00A0, matched by \s)
        expect(container.textContent).toMatch(new RegExp(`${label}\\s*${value}`));
    });

    it('displays all stats together with their values', () => {
        const { container } = render(
            <FighterStats
                class_specific={{
                    action_surges: 2,
                    indomitable_uses: 3,
                    extra_attacks: 1,
                }}
            />
        );
        expect(screen.getByText('Action Surges:')).toBeInTheDocument();
        expect(screen.getByText('Indomitable Uses:')).toBeInTheDocument();
        expect(screen.getByText('Extra Attacks:')).toBeInTheDocument();
        expect(container.textContent).toMatch(/Action Surges:\s*2/);
        expect(container.textContent).toMatch(/Indomitable Uses:\s*3/);
        expect(container.textContent).toMatch(/Extra Attacks:\s*1/);
    });

    it('renders no stat rows when every count is 0', () => {
        const { container } = render(
            <FighterStats
                class_specific={{
                    action_surges: 0,
                    indomitable_uses: 0,
                    extra_attacks: 0,
                }}
            />
        );
        expect(screen.queryByText(/Action Surges/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Indomitable Uses/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Extra Attacks/)).not.toBeInTheDocument();
        expect(container.textContent).toBe('');
    });
});