// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import BardStats from './BardStats';

describe('BardStats', () => {
    it.each([
        ['null', null],
        ['undefined', undefined],
    ])('returns null when class_specific is %s', (name, classSpecific) => {
        const { container } = render(<BardStats class_specific={classSpecific} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays all bard stats with their values', () => {
        const { container } = render(
            <BardStats
                class_specific={{
                    bardic_inspiration_die: 8,
                    song_of_rest_die: 6,
                    magical_secrets_max_5: 2,
                    magical_secrets_max_7: 1,
                    magical_secrets_max_9: 1,
                }}
            />
        );
        expect(screen.getByText('Bardic Inspiration Die:')).toBeInTheDocument();
        expect(screen.getByText('Song of Rest Die:')).toBeInTheDocument();
        expect(screen.getByText('Magical Secrets:')).toBeInTheDocument();
        // Values follow their bold labels separated by &nbsp; (U+00A0, matched by \s)
        expect(container.textContent).toMatch(/Bardic Inspiration Die:\s*d8/);
        expect(container.textContent).toMatch(/Song of Rest Die:\s*d6/);
        expect(container.textContent).toMatch(/2 of level 5 or below/);
        expect(container.textContent).toMatch(/1 of level 7 or below/);
        expect(container.textContent).toMatch(/1 of level 9 or below/);
    });

    it('omits stats whose value is 0 or missing', () => {
        render(<BardStats class_specific={{ bardic_inspiration_die: 0, song_of_rest_die: 6 }} />);
        expect(screen.getByText('Song of Rest Die:')).toBeInTheDocument();
        expect(screen.queryByText(/Bardic Inspiration Die/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Magical Secrets/)).not.toBeInTheDocument();
    });
});