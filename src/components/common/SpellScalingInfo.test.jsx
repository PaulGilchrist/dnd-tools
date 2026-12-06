import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import SpellScalingInfo from './SpellScalingInfo';

describe('SpellScalingInfo', () => {
    it('returns null-ish output for a spell with no scaling', () => {
        const { container } = render(<SpellScalingInfo spell={{ name: 'Fire Bolt' }} />);
        expect(container.textContent).toBe('');
    });

    it('handles a missing spell', () => {
        const { container } = render(<SpellScalingInfo spell={null} />);
        expect(container.firstChild).toBeNull();
    });

    // Magic-Missile-style scaling, distinct from slot upcasting. 5e only in this data.
    it('renders damage_at_character_level under its own label', () => {
        const { container } = render(
            <SpellScalingInfo spell={{
                damage: { damage_at_character_level: { 1: '1d6', 5: '2d6', 11: '3d6', 17: '4d6' } },
            }} />
        );
        expect(container.textContent).toContain('At Character Levels:');
        expect(container.textContent).toContain('1d6 (1st character level)');
        expect(container.textContent).toContain('4d6 (17th character level)');
    });

    it('renders damage_at_slot_level as "At Higher Levels"', () => {
        const { container } = render(
            <SpellScalingInfo spell={{ damage: { damage_at_slot_level: { 2: '2d6', 3: '3d6' } } }} />
        );
        expect(container.textContent).toContain('At Higher Levels:');
        expect(container.textContent).toContain('2d6 (2nd level)');
    });

    // 18 of the 2024 cantrips store character-level scaling under the SLOT-level key, keyed from 0.
    // "At Higher Levels … 0th level" is wrong twice over.
    it('labels a 0-keyed slot map as character levels', () => {
        const { container } = render(
            <SpellScalingInfo spell={{
                damage: { damage_at_slot_level: { 0: '1d10', 5: '2d10', 11: '3d10', 17: '4d10' } },
            }} />
        );
        expect(container.textContent).toContain('At Character Levels:');
        expect(container.textContent).not.toContain('At Higher Levels');
        expect(container.textContent).not.toContain('0th');
        expect(container.textContent).toContain('1d10 (1st character level)');
        expect(container.textContent).toContain('4d10 (17th character level)');
    });

    it('does not relabel a normal slot map', () => {
        const { container } = render(
            <SpellScalingInfo spell={{ damage: { damage_at_slot_level: { 5: '5d6', 6: '6d6' } } }} />
        );
        expect(container.textContent).toContain('At Higher Levels:');
        expect(container.textContent).not.toContain('character level');
    });

    it('renders heal_at_slot_level', () => {
        const { container } = render(
            <SpellScalingInfo spell={{ healAtSlotLevel: { 2: '5', 3: '10', 9: '40' } }} />
        );
        expect(container.textContent).toContain('Healing:');
        expect(container.textContent).toContain('5 (2nd level)');
        expect(container.textContent).toContain('40 (9th level)');
    });

    it('renders upcast_at_slot_level', () => {
        const { container } = render(
            <SpellScalingInfo spell={{ upcastAtSlotLevel: { 4: '1 target', 5: '2 targets' } }} />
        );
        expect(container.textContent).toContain('Upcast:');
        expect(container.textContent).toContain('1 target (4th level)');
        expect(container.textContent).toContain('2 targets (5th level)');
    });

    it('renders all four maps when a spell carries them', () => {
        const { container } = render(
            <SpellScalingInfo spell={{
                damage: {
                    damage_at_slot_level: { 2: '2d6' },
                    damage_at_character_level: { 1: '1d6' },
                },
                healAtSlotLevel: { 2: '5' },
                upcastAtSlotLevel: { 4: '1 target' },
            }} />
        );
        const text = container.textContent;

        expect(text).toContain('At Higher Levels:');
        expect(text).toContain('At Character Levels:');
        expect(text).toContain('Healing:');
        expect(text).toContain('Upcast:');
    });

    it('ignores a non-object damage block', () => {
        const { container } = render(<SpellScalingInfo spell={{ damage: 'fire' }} />);
        expect(container.textContent).toBe('');
    });
});