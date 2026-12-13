// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import RaceItem2024 from './RaceItem2024';

// Minimal focused file — RaceItem2024 previously had no dedicated test: its
// body-block children (RaceTraits/RaceSubraces) are covered in
// RaceComponents2024.test.jsx and the lane's deep-link behaviour in
// Races.subraceDeepLink.test.jsx, but nothing pinned the card's own prop
// contract. This file pins the F8 prop-absent contract only (wave 2 of the
// repo-wide onExpand guard sweep; the 5e sibling's pin lives in
// rules/RaceItem.test.jsx). No htmlUtils mock needed: collapsed renders never
// reach renderHtmlContent (the body is gated on `expand`).
describe('RaceItem2024', () => {
    const mockRace = {
        name: 'Hill Dwarf',
        size: 'Medium',
        speed: 25,
        description: '<p>Hardy and steadfast.</p>',
        languages: ['Common', 'Dwarvish'],
    };

    // Regression (F8 class, 2026-12-13 wave 2): onExpand is optional — the parent
    // notification must never throw when the prop is omitted. RaceItem2024 is fully
    // controlled (the expand prop drives the body), so with the prop omitted both
    // header toggle paths (mouse click and the shared cardToggleProps keyboard
    // contract) are silent no-ops: the card stays collapsed and expansion remains
    // parent-driven. Pre-fix this threw TypeError: onExpand is not a function.
    it('does not throw on click or keyboard with no onExpand prop; card stays collapsed (controlled)', () => {
        render(<RaceItem2024 race={mockRace} expand={false} />);
        const toggle = screen.getByText('Hill Dwarf').closest('[role="button"]');

        expect(() => fireEvent.click(toggle)).not.toThrow();
        expect(screen.queryByText(/Hardy and steadfast\./)).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
        expect(screen.queryByText(/Hardy and steadfast\./)).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });
});