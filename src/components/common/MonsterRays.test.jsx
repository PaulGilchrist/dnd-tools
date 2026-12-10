import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterRays from './MonsterRays';

// The real Beholder ray shape, trimmed.
const CHARM_RAY = {
    key: 'charm',
    name: 'Charm Ray',
    save_ability: 'Wisdom',
    damage_dice: '3d8',
    damage_type: 'Psychic',
    dc_success: 'half',
    conditions: ['charmed'],
    clock_rounds: 600,
    duration_note: 'for 1 hour or until it takes damage',
    save_effect: '13 (3d8) Psychic damage, and the target has the Charmed condition for 1 hour.',
};

describe('MonsterRays', () => {
    it('returns null for an empty or missing list', () => {
        const { container } = render(<MonsterRays rays={[]} />);
        expect(container.firstChild).toBeNull();

        const { container: c2 } = render(<MonsterRays rays={null} />);
        expect(c2.firstChild).toBeNull();
    });

    it('renders a heading and one row per ray', () => {
        render(<MonsterRays rays={[CHARM_RAY]} />);
        expect(screen.getByText('Eye Rays:')).toBeInTheDocument();
        expect(screen.getByText('Charm Ray')).toBeInTheDocument();
    });

    it('renders save ability, damage and conditions as prose', () => {
        const { container } = render(<MonsterRays rays={[CHARM_RAY]} />);

        const text = container.textContent;

        expect(text).toContain('Wisdom saving throw');
        expect(text).toContain('13 (3d8) psychic damage');
        expect(text).toContain('Success: Half');
        expect(text).toContain('Charmed condition');
    });

    it('keeps the engine-internal sub-keys reachable (Q2 decision)', () => {
        const { container } = render(<MonsterRays rays={[CHARM_RAY]} />);
        // clock_rounds is engine-internal but must not be silently dropped.
        expect(container.textContent).toContain('600');
    });

    it('falls back to the key when a ray has no name', () => {
        const { container } = render(<MonsterRays rays={[{ key: 'petrification', damage_dice: '6d8' }]} />);
        expect(container.textContent).toContain('Petrification');
    });

    it('renders every ray of the Beholder set', () => {
        const rays = Array.from({ length: 10 }, (_, i) => ({ key: `ray${i}`, name: `Ray ${i}`, damage_dice: '1d6' }));
        const { container } = render(<MonsterRays rays={rays} />);
        expect(container.querySelectorAll('.monster-ray')).toHaveLength(10);
    });
});