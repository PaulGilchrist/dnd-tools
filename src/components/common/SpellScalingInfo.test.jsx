// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import SpellScalingInfo from './SpellScalingInfo';

describe('SpellScalingInfo', () => {
    // Empty-input contract: nothing visible, no crash — however the spell is empty.
    it.each([
        ['a missing spell', null],
        ['a spell with no scaling maps', { name: 'Fire Bolt' }],
        ['a non-object damage block', { damage: 'fire' }],
    ])('renders no output for %s', (_label, spell) => {
        const { container } = render(<SpellScalingInfo spell={spell} />);
        expect(container.textContent).toBe('');
    });

    // Magic-Missile-style scaling, distinct from slot upcasting. 5e only in this data.
    it('renders damage_at_character_level under its own "At Character Levels" label', () => {
        const { container } = render(
            <SpellScalingInfo spell={{
                damage: { damage_at_character_level: { 1: '1d6', 5: '2d6', 11: '3d6', 17: '4d6' } },
            }} />
        );
        expect(container.textContent).toContain('At Character Levels:');
        expect(container.textContent).toContain('1d6 (1st character level)');
        expect(container.textContent).toContain('4d6 (17th character level)');
    });

    // Keys far from 0: a plain slot map must stay "At Higher Levels" and never be relabelled.
    it('renders a normal slot map as "At Higher Levels" without relabelling it', () => {
        const { container } = render(
            <SpellScalingInfo spell={{ damage: { damage_at_slot_level: { 5: '5d6', 6: '6d6' } } }} />
        );
        expect(container.textContent).toContain('At Higher Levels:');
        expect(container.textContent).toContain('5d6 (5th level)');
        expect(container.textContent).not.toContain('character level');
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

    it.each([
        ['healAtSlotLevel', { 2: '5', 3: '10', 9: '40' }, 'Healing:', '5 (2nd level)', '40 (9th level)'],
        ['upcastAtSlotLevel', { 4: '1 target', 5: '2 targets' }, 'Upcast:', '1 target (4th level)', '2 targets (5th level)'],
    ])('renders %s under its own label', (prop, map, label, first, last) => {
        const { container } = render(<SpellScalingInfo spell={{ [prop]: map }} />);
        expect(container.textContent).toContain(label);
        expect(container.textContent).toContain(first);
        expect(container.textContent).toContain(last);
    });
});