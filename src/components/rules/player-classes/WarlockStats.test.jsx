// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import WarlockStats from './WarlockStats';

describe('WarlockStats', () => {
    it('renders nothing when class_specific is missing', () => {
        const { container } = render(<WarlockStats class_specific={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders nothing when the warlock has no invocations and no mystic arcanum', () => {
        const { container } = render(
            <WarlockStats class_specific={{ invocations_known: 0 }} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('displays invocations known with its count', () => {
        render(<WarlockStats class_specific={{ invocations_known: 2 }} />);
        const label = screen.getByText(/Invocations Known/);
        expect(label.parentElement).toHaveTextContent(/Invocations Known:\s*2/);
    });

    it('displays only the mystic arcanum levels the warlock has', () => {
        render(<WarlockStats class_specific={{ mystic_arcanum_level_7: 2 }} />);
        expect(screen.getByText(/Mystic Arcanum/)).toBeInTheDocument();
        expect(screen.getByText(/Level 7 = 2/)).toBeInTheDocument();
        expect(screen.queryByText(/Level 6/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Level 8/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Level 9/)).not.toBeInTheDocument();
    });

    it('displays each mystic arcanum level with its own count', () => {
        render(
            <WarlockStats
                class_specific={{
                    mystic_arcanum_level_6: 1,
                    mystic_arcanum_level_7: 2,
                    mystic_arcanum_level_8: 3,
                    mystic_arcanum_level_9: 4,
                }}
            />
        );
        expect(screen.getByText(/Level 6 = 1/)).toBeInTheDocument();
        expect(screen.getByText(/Level 7 = 2/)).toBeInTheDocument();
        expect(screen.getByText(/Level 8 = 3/)).toBeInTheDocument();
        expect(screen.getByText(/Level 9 = 4/)).toBeInTheDocument();
    });
});
