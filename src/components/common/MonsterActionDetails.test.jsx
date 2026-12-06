import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import MonsterActionDetails from './MonsterActionDetails';

describe('MonsterActionDetails', () => {
    it('returns null for a non-object', () => {
        const { container } = render(<MonsterActionDetails action={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when there is nothing to show', () => {
        const { container } = render(<MonsterActionDetails action={{ name: 'Nothing' }} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders the Tier-1 clauses', () => {
        const { container } = render(
            <MonsterActionDetails action={{
                description: '',
                attack_bonus: 4,
                damage_dice_primary: '1d4 + 2',
                damage_type_primary: 'slashing',
                reach: '5 ft.',
                escape_dc: 14,
                spell_save_dc: 13,
            }} />
        );
        const text = container.textContent;

        expect(text).toContain('+4 to hit');
        expect(text).toContain('4 (1d4 + 2) slashing damage');
        expect(text).toContain('reach 5 ft.');
        expect(text).toContain('Escape DC 14');
        expect(text).toContain('Spell save DC 13');
    });

    it('renders a rays sub-table', () => {
        const { container } = render(
            <MonsterActionDetails action={{
                name: 'Eye Rays',
                description: '',
                rays: [{ key: 'charm', name: 'Charm Ray', damage_dice: '3d8', damage_type: 'Psychic' }],
            }} />
        );
        expect(container.textContent).toContain('Eye Rays:');
        expect(container.textContent).toContain('Charm Ray');
    });

    it('renders a zone as labelled fields', () => {
        const { container } = render(
            <MonsterActionDetails action={{
                name: 'Darkness Aura',
                description: '',
                zone: { radius_ft: 15, noun: 'darkness', recurring_damage: '2d6' },
            }} />
        );
        expect(container.textContent).toContain('Zone:');
        expect(container.textContent).toContain('15');
        expect(container.textContent).toContain('darkness');
    });

    it('renders unrecognised fields through the generic fallback', () => {
        const { container } = render(
            <MonsterActionDetails action={{
                name: 'Frightful Presence',
                description: '',
                repeat_save: { condition: 'frightened', save_type: 'Wisdom', duration_minutes: 1 },
                success_immunity: { effect: 'gaze_immunity', duration_minutes: 60 },
                hp_threshold_kill: 25,
            }} />
        );
        const text = container.textContent;

        // The generic fallback is what makes a one-off field reachable without a bespoke component.
        expect(text).toContain('frightened');
        expect(text).toContain('gaze_immunity');
        expect(text).toContain('25');
    });

    it('renders variants and roar stages as lists', () => {
        const { container } = render(
            <MonsterActionDetails action={{
                name: 'Multiattack',
                description: '',
                variants: [{ label: 'Beguiling Gaze', description: 'Stunned.' }],
                roar_stages: [{ stage: 1, label: 'First Roar', description: 'DC 20 Wisdom.' }],
            }} />
        );
        const text = container.textContent;

        expect(text).toContain('Variants:');
        expect(text).toContain('Beguiling Gaze');
        expect(text).toContain('Roar Stages:');
        expect(text).toContain('First Roar');
    });
});