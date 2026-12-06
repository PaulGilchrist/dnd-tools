import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SingleInfo, ClassInfo, SpellSlotsInfo } from './FieldInfo';
import { asDie } from '../../utils/fieldFormatters';

describe('SingleInfo', () => {
    it('returns null when the field is absent', () => {
        const { container } = render(<SingleInfo source={{}} config={{ field: 'n', label: 'N' }} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders label, prefix, value and suffix', () => {
        render(<SingleInfo source={{ n: 2 }} config={{ field: 'n', label: 'Rages', prefix: '+' }} />);
        expect(screen.getByText(/Rages/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('+2');
    });

    it('applies a formatter', () => {
        render(<SingleInfo source={{ n: 8 }} config={{ field: 'n', label: 'Bardic Die', format: asDie }} />);
        expect(document.body.textContent).toContain('d8');
    });

    it('renders a suffix', () => {
        render(<SingleInfo source={{ n: 3 }} config={{ field: 'n', label: 'Sneak Attack', suffix: 'd6' }} />);
        expect(document.body.textContent).toContain('3d6');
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

    it('returns null without a config', () => {
        const { container } = render(<ClassInfo source={{ rages: 2 }} config={undefined} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null with an empty field list', () => {
        const { container } = render(<ClassInfo source={{ rages: 2 }} config={{ fields: [] }} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when no field is present', () => {
        const { container } = render(<ClassInfo source={{}} config={config} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders only the fields that are present', () => {
        render(<ClassInfo source={{ rages: 2, rage_damage: 2 }} config={config} />);
        expect(screen.getByText(/Rages/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('+2');
        expect(screen.queryByText(/Missing/)).not.toBeInTheDocument();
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
    it('returns null when there is nothing to show', () => {
        const { container } = render(<SpellSlotsInfo source={{}} config={{ maxLevel: 9 }} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null without a maxLevel', () => {
        const { container } = render(<SpellSlotsInfo source={{ cantrips_known: 2 }} config={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders cantrips, prepared spells and slots', () => {
        render(
            <SpellSlotsInfo
                source={{ cantrips_known: 2, prepared_spells: 4, spell_slots_level_1: 4, spell_slots_level_3: 2 }}
                config={{ maxLevel: 9 }}
            />
        );
        expect(screen.getByText(/Cantrips Known/)).toBeInTheDocument();
        expect(screen.getByText(/Prepared Spells/)).toBeInTheDocument();
        expect(screen.getByText(/4 of level 1/)).toBeInTheDocument();
        expect(screen.getByText(/2 of level 3/)).toBeInTheDocument();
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
        render(<SpellSlotsInfo source={{ spell_slots_level_1: 0, spell_slots_level_2: 2 }} config={{ maxLevel: 9 }} />);
        expect(screen.queryByText(/of level 1/)).not.toBeInTheDocument();
        expect(screen.getByText(/2 of level 2/)).toBeInTheDocument();
    });
});
