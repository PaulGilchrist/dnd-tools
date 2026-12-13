// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import RangerStats from './RangerStats';

describe('RangerStats', () => {
    it.each([undefined, null])(
        'renders nothing when class_specific is %s',
        (classSpecific) => {
            const { container } = render(<RangerStats class_specific={classSpecific} />);
            expect(container.firstChild).toBeNull();
        }
    );

    it.each([
        ['Favored Enemies', 'favored_enemies', 2],
        ['Favored Terrain', 'favored_terrain', 3],
    ])('displays %s with its own value', (label, field, value) => {
        render(<RangerStats class_specific={{ [field]: value }} />);
        const line = screen.getByText(new RegExp(label)).closest('div');
        expect(line).not.toBeNull();
        expect(line.textContent).toContain(String(value));
    });

    it.each(['favored_enemies', 'favored_terrain'])(
        'hides %s when its value is 0',
        (field) => {
            render(<RangerStats class_specific={{ [field]: 0 }} />);
            expect(screen.queryByText(/Favored/)).not.toBeInTheDocument();
        }
    );
});