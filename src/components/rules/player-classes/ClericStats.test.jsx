// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import ClericStats from './ClericStats';

describe('ClericStats', () => {
    it.each([
        { label: 'class_specific is not provided', class_specific: undefined },
        { label: 'class_specific is null', class_specific: null },
    ])('renders nothing when $label', ({ class_specific }) => {
        const { container } = render(<ClericStats class_specific={class_specific} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('displays both stats with their values', () => {
        const { container } = render(
            <ClericStats
                class_specific={{ channel_divinity_charges: 2, destroy_undead_cr: 3 }}
            />
        );
        expect(container.textContent).toMatch(/Channel Divinity Charges:\s*2/);
        expect(container.textContent).toMatch(/Destroy Undead CR:\s*3/);
    });

    it('hides stats whose value is zero', () => {
        const { container } = render(
            <ClericStats class_specific={{ channel_divinity_charges: 0, destroy_undead_cr: 0 }} />
        );
        expect(container.textContent).not.toMatch(/Channel Divinity Charges|Destroy Undead CR/);
    });
});