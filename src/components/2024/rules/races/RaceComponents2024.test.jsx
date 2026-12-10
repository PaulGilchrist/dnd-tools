import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RaceSubraces } from './RaceComponents2024';

// RaceItem.test.jsx convention: the real DOMPurify path is covered by
// utils/htmlUtils.test.js — these id tests never reach a description anyway, but
// the mock keeps the module boundary identical to the sibling card tests.
vi.mock('../../../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// 2024 subrace entries carry NO `index` field (verified against
// public/data/2024/races.json), so the deep-link id derives from the slugified
// name via getSubraceKey — the same scheme 5e uses when an index IS present, so
// `?index=hill-dwarf` resolves under BOTH versions.
describe('RaceSubraces', () => {
    const dwarf2024 = {
        name: 'Dwarf',
        subraces: [
            { name: 'Hill Dwarf', description: 'Stout and hardy.' },
            { name: 'Mountain Dwarf' },
        ],
    };

    it('returns null when the race has no subraces', () => {
        const { container } = render(<RaceSubraces race={{ name: 'Human' }} />);
        expect(container.firstChild).toBeNull();
    });

    it('ids each subrace item from its slugified name — no index field in 2024 data', () => {
        const { container } = render(<RaceSubraces race={dwarf2024} />);
        const items = container.querySelectorAll('.subrace-item');
        expect(items).toHaveLength(2);
        expect(items[0].id).toBe('hill-dwarf');
        expect(items[1].id).toBe('mountain-dwarf');
    });

    it('prefers an index field when one is present (scheme stays identical to 5e)', () => {
        const { container } = render(
            <RaceSubraces race={{ name: 'Dwarf', subraces: [{ index: 'Custom Key', name: 'Whatever' }] }} />
        );
        expect(container.querySelector('.subrace-item').id).toBe('custom-key');
    });

    it('omits the id attribute for a subrace with neither index nor name', () => {
        const { container } = render(<RaceSubraces race={{ name: 'Dwarf', subraces: [{}] }} />);
        // The defensive `subrace-${idx}` key keeps React happy; the id is dropped.
        expect(container.querySelector('.subrace-item')).not.toHaveAttribute('id');
        expect(screen.getByText('Subrace 1')).toBeInTheDocument();
    });

    it('renders each subrace id exactly once (id-uniqueness regression lock)', () => {
        render(<RaceSubraces race={dwarf2024} />);
        expect(document.querySelectorAll('#hill-dwarf')).toHaveLength(1);
        expect(document.querySelectorAll('#mountain-dwarf')).toHaveLength(1);
        expect(document.querySelector('#hill-dwarf')).toHaveClass('subrace-item');
    });
});