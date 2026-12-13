// @maintained-by-ai 2026-12-12
/**
 * Unit coverage for MagicItemCard's interactive contract: the null guard, badge
 * rendering, expand-prop syncing, header click/keyboard toggling, and the
 * bookmark checkbox.
 *
 * Deliberately NOT covered here (covered elsewhere):
 * - initial `expand` rendering + full-dataset markup sweep → MagicItemCard.smoke.test.jsx
 * - the keyboard/aria contract itself → src/utils/cardToggleProps.test.jsx
 * - list-level wiring → MagicItems.*.test.jsx (they mock this component)
 */
import { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MagicItemCard from './MagicItemCard';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('MagicItemCard', () => {
    const createMagicItem = (overrides = {}) => ({
        index: 'ring-of-protection',
        name: 'Ring of Protection',
        type: 'Ring',
        rarity: 'Rare',
        subtype: null,
        requiresAttunement: true,
        bookmarked: false,
        description: 'You have a +1 bonus to AC and saving throws.',
        ...overrides,
    });

    const mockOnExpand = vi.fn();
    const mockOnBookmarkChange = vi.fn();

    const renderCard = (magicItem, expand = false) => render(
        <MagicItemCard
            magicItem={magicItem}
            expand={expand}
            onExpand={mockOnExpand}
            onBookmarkChange={mockOnBookmarkChange}
        />
    );

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders nothing when magicItem is not provided', () => {
        const { container } = renderCard(null);
        expect(container.firstChild).toBeNull();
    });

    it('shows the name plus type, rarity, attunement, and subtype badges', () => {
        renderCard(createMagicItem({ subtype: 'Weapon' }));
        expect(screen.getByText('Ring of Protection')).toBeInTheDocument();
        expect(screen.getByText('Ring')).toBeInTheDocument();
        expect(screen.getByText('Rare')).toBeInTheDocument();
        expect(screen.getByText('Attunement')).toBeInTheDocument();
        expect(screen.getByText(/Weapon/)).toBeInTheDocument();
    });

    it('omits the attunement badge and subtype text when absent', () => {
        renderCard(createMagicItem({ requiresAttunement: false }));
        expect(screen.queryByText('Attunement')).not.toBeInTheDocument();
        expect(screen.queryByText(/Weapon/)).not.toBeInTheDocument();
    });

    it('expands and collapses as the expand prop changes, rendering the description HTML', () => {
        const { rerender } = renderCard(createMagicItem(), false);
        expect(screen.queryByText(/Description:/)).not.toBeInTheDocument();

        rerender(
            <MagicItemCard
                magicItem={createMagicItem()}
                expand
                onExpand={mockOnExpand}
                onBookmarkChange={mockOnBookmarkChange}
            />
        );
        expect(screen.getByText(/Description:/)).toBeInTheDocument();
        expect(screen.getByText(/bonus to AC/)).toBeInTheDocument();

        rerender(
            <MagicItemCard
                magicItem={createMagicItem()}
                expand={false}
                onExpand={mockOnExpand}
                onBookmarkChange={mockOnBookmarkChange}
            />
        );
        expect(screen.queryByText(/Description:/)).not.toBeInTheDocument();
    });

    it('hides the description section when the item has no description', () => {
        renderCard(createMagicItem({ description: null }), true);
        expect(screen.queryByText(/Description:/)).not.toBeInTheDocument();
    });

    it('toggles expansion from the header via click and Enter key', () => {
        // The card is parent-controlled: its sync effect reverts local state when the
        // expand prop doesn't follow, so mirror the real MagicItems.jsx wiring.
        const Harness = () => {
            const [expand, setExpand] = useState(false);
            return (
                <MagicItemCard
                    magicItem={createMagicItem()}
                    expand={expand}
                    onExpand={(next) => { mockOnExpand(next); setExpand(next); }}
                    onBookmarkChange={mockOnBookmarkChange}
                />
            );
        };
        render(<Harness />);

        fireEvent.click(screen.getByText('Ring of Protection'));
        expect(mockOnExpand).toHaveBeenCalledWith(true);
        expect(screen.getByText(/Description:/)).toBeInTheDocument();

        fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
        expect(mockOnExpand).toHaveBeenLastCalledWith(false);
        expect(screen.queryByText(/Description:/)).not.toBeInTheDocument();
    });

    it.each([
        [false, true],
        [true, false],
    ])('reports a bookmark change from %s to %s and reflects the checked state', (bookmarked, next) => {
        renderCard(createMagicItem({ bookmarked }));
        const checkbox = screen.getByRole('checkbox', { name: 'Bookmarked' });
        if (bookmarked) {
            expect(checkbox).toBeChecked();
        } else {
            expect(checkbox).not.toBeChecked();
        }

        fireEvent.click(checkbox);
        expect(mockOnBookmarkChange).toHaveBeenCalledWith('ring-of-protection', next);
    });

    // Regression (F8 class, 2026-12-13 wave 1): onExpand is optional — the parent
    // notification must never throw when the prop is omitted. MagicItemCard is
    // semi-controlled (useState + prop-sync effect), and with the prop omitted the
    // sync effect reverts any local flip back to the (static) expand prop — the
    // documented parent-controlled behavior above — so both header toggle paths
    // (mouse click and the cardToggleProps keyboard contract) are no-throw and the
    // card stays collapsed. Pre-fix this threw TypeError: onExpand is not a
    // function from toggleDetails, BEFORE the sync effect could revert.
    it('does not throw on click or keyboard with no onExpand prop; card stays collapsed', () => {
        render(<MagicItemCard magicItem={createMagicItem()} expand={false} />);
        const toggle = screen.getByText('Ring of Protection').closest('[role="button"]');

        expect(() => fireEvent.click(toggle)).not.toThrow();
        expect(screen.queryByText(/Description:/)).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
        expect(screen.queryByText(/Description:/)).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });
});