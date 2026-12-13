// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import MonsterActionDetails from './MonsterActionDetails';

describe('MonsterActionDetails', () => {
    it('returns null for a non-object action or one with nothing to show', () => {
        const { container: nullish } = render(<MonsterActionDetails action={null} />);
        expect(nullish.firstChild).toBeNull();

        const { container: empty } = render(<MonsterActionDetails action={{ name: 'Nothing' }} />);
        expect(empty.firstChild).toBeNull();
    });

    it('renders the DC clauses no dedicated renderer owns', () => {
        // Attack / damage / reach clause wiring is covered by MonsterActions.test.jsx (bug B1)
        // and the buildActionClauses unit tests; escape_dc and spell_save_dc are only
        // reachable through this component.
        const { container } = render(
            <MonsterActionDetails action={{
                description: '',
                escape_dc: 14,
                spell_save_dc: 13,
            }} />
        );
        const text = container.textContent;

        expect(text).toContain('Escape DC 14');
        expect(text).toContain('Spell save DC 13');
    });

    it('renders structured sub-objects and unrecognized fields', () => {
        // Each sub-object is gated independently; one render proves every gate opens.
        // MonsterRays / MonsterGenericFields internals are covered by their own tests —
        // this is the wiring that decides what reaches them.
        const { container } = render(
            <MonsterActionDetails action={{
                name: 'Eye Rays',
                description: '',
                rays: [{ key: 'charm', name: 'Charm Ray', damage_dice: '3d8', damage_type: 'Psychic' }],
                zone: { radius_ft: 15, noun: 'darkness', recurring_damage: '2d6' },
                variants: [{ label: 'Beguiling Gaze', description: 'Stunned.' }],
                roar_stages: [{ stage: 1, label: 'First Roar', description: 'DC 20 Wisdom.' }],
                repeat_save: { condition: 'frightened', save_type: 'Wisdom', duration_minutes: 1 },
                success_immunity: { effect: 'gaze_immunity', duration_minutes: 60 },
                hp_threshold_kill: 25,
            }} />
        );
        const text = container.textContent;

        expect(text).toContain('Eye Rays:');
        expect(text).toContain('Charm Ray');
        expect(text).toContain('Zone:');
        expect(text).toContain('darkness');
        expect(text).toContain('Variants:');
        expect(text).toContain('Beguiling Gaze');
        expect(text).toContain('Roar Stages:');
        expect(text).toContain('First Roar');
        // The generic fallback is what makes a one-off field reachable without a bespoke component.
        expect(text).toContain('frightened');
        expect(text).toContain('gaze_immunity');
        expect(text).toContain('25');
    });
});
