// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { SingleInfo, ClassInfo, SpellSlotsInfo } from './FieldInfo';
import { asDie } from '../../utils/fieldFormatters';

// shouldRender's null/zero/condition logic is unit-tested in src/utils/fieldRenderers.test.js and
// the SingleInfo linkTo wiring is pinned through FighterInfo in
// src/components/2024/rules/player-classes/ClassLevelRenderers.test.jsx. What is tested here is
// each component's own rendering contract.

describe('SingleInfo', () => {
    it('returns null when the field is absent', () => {
        const { container } = render(<SingleInfo source={{}} config={{ field: 'n', label: 'N' }} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders label, prefix, value and suffix', () => {
        const { container } = render(
            <SingleInfo source={{ n: 3 }} config={{ field: 'n', label: 'Sneak Attack', prefix: '+', suffix: 'd6' }} />
        );
        expect(container.textContent).toMatch(/Sneak Attack:\s*\+3d6/);
    });

    it('applies a formatter', () => {
        const { container } = render(
            <SingleInfo source={{ n: 8 }} config={{ field: 'n', label: 'Bardic Die', format: asDie }} />
        );
        expect(container.textContent).toMatch(/Bardic Die:\s*d8/);
    });
});

describe('ClassInfo', () => {
    const config = {
        fields: [
            { field: 'rages', label: 'Rages' },
            { field: 'rage_damage', label: 'Rage Damage', prefix: '+' },
            { field: 'missing', label: 'Missing' },
        ],
    };

    it.each([
        ['no config', undefined],
        ['an empty field list', { fields: [] }],
    ])('returns null with %s', (_label, cfg) => {
        const { container } = render(<ClassInfo source={{ rages: 2 }} config={cfg} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when no field is present', () => {
        const { container } = render(<ClassInfo source={{}} config={config} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders only the fields that are present', () => {
        const { container } = render(<ClassInfo source={{ rages: 2, rage_damage: 2 }} config={config} />);
        expect(container.textContent).toMatch(/Rages:\s*2/);
        expect(container.textContent).toMatch(/Rage Damage:\s*\+2/);
        expect(container.textContent).not.toContain('Missing');
    });

    it('honours per-field conditions', () => {
        const conditional = {
            fields: [{ field: 'n', label: 'Gated', condition: (s) => s.allow === true }],
        };
        const denied = render(<ClassInfo source={{ n: 5, allow: false }} config={conditional} />);
        expect(denied.container.firstChild).toBeNull();
        const allowed = render(<ClassInfo source={{ n: 5, allow: true }} config={conditional} />);
        expect(allowed.container.textContent).toContain('Gated');
    });
});

describe('SpellSlotsInfo', () => {
    it.each([
        ['without a maxLevel', { cantrips_known: 2 }, {}],
        ['with nothing to show', {}, { maxLevel: 9 }],
    ])('returns null %s', (_label, source, cfg) => {
        const { container } = render(<SpellSlotsInfo source={source} config={cfg} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders cantrips, prepared spells and slots up to maxLevel', () => {
        const { container } = render(
            <SpellSlotsInfo
                source={{
                    cantrips_known: 2,
                    prepared_spells: 4,
                    spell_slots_level_1: 4,
                    spell_slots_level_3: 2,
                    spell_slots_level_4: 1,
                }}
                config={{ maxLevel: 3 }}
            />
        );
        expect(container.textContent).toMatch(/Cantrips Known:\s*2/);
        expect(container.textContent).toMatch(/Prepared Spells:\s*4/);
        expect(container.textContent).toContain('4 of level 1');
        expect(container.textContent).toContain('2 of level 3');
        // Slots above maxLevel are out of range for the caster and must not render.
        expect(container.textContent).not.toContain('of level 4');
    });

    it('renders spells known by default and can suppress it', () => {
        const shown = render(<SpellSlotsInfo source={{ spells_known: 4 }} config={{ maxLevel: 9 }} />);
        expect(shown.container.textContent).toContain('Spells Known');

        const hidden = render(
            <SpellSlotsInfo source={{ spells_known: 4 }} config={{ maxLevel: 9, showSpellsKnown: false }} />
        );
        expect(hidden.container.textContent).not.toContain('Spells Known');
    });

    it('skips zero-value slots', () => {
        const { container } = render(
            <SpellSlotsInfo source={{ spell_slots_level_1: 0, spell_slots_level_2: 2 }} config={{ maxLevel: 9 }} />
        );
        expect(container.textContent).not.toContain('of level 1');
        expect(container.textContent).toContain('2 of level 2');
    });
});
