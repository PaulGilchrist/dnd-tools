// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import RogueStats from './RogueStats';

describe('RogueStats', () => {
    it('returns null when class_specific is missing or has no sneak_attack', () => {
        const { container, unmount } = render(<RogueStats class_specific={null} />);
        expect(container.firstChild).toBeNull();
        unmount();

        const second = render(<RogueStats class_specific={{}} />);
        expect(second.container.firstChild).toBeNull();
    });

    it('displays the sneak attack dice', () => {
        const { container } = render(
            <RogueStats
                class_specific={{
                    sneak_attack: { dice_count: 2, dice_value: 6 },
                }}
            />
        );
        expect(screen.getByText(/Sneak Attack/)).toBeInTheDocument();
        expect(container).toHaveTextContent('2d6');
    });
});
