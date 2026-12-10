import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ChoiceInfo, ChoiceGroup, DiceInfo, TableInfo } from './FieldInfoVariants';

describe('ChoiceInfo', () => {
    it('renders a choose-from list', () => {
        render(
            <ChoiceInfo
                source={{ language_choices: { choose: 1, from: ['Celestial', 'Draconic'] } }}
                config={{ field: 'language_choices', label: 'Languages' }}
            />
        );
        expect(screen.getByText(/Languages/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('Choose 1 from Celestial, Draconic');
    });

    it('returns null when the field is absent or malformed', () => {
        const absent = render(<ChoiceInfo source={{}} config={{ field: 'x', label: 'X' }} />);
        expect(absent.container.firstChild).toBeNull();

        const malformed = render(<ChoiceInfo source={{ x: { choose: 1 } }} config={{ field: 'x', label: 'X' }} />);
        expect(malformed.container.firstChild).toBeNull();

        const empty = render(<ChoiceInfo source={{ x: { choose: 1, from: [] } }} config={{ field: 'x', label: 'X' }} />);
        expect(empty.container.firstChild).toBeNull();
    });

    it('omits the count when choose is absent', () => {
        render(<ChoiceInfo source={{ x: { from: ['a'] } }} config={{ field: 'x', label: 'X' }} />);
        expect(document.body.textContent).toContain('Choose from a');
    });

    it('accepts a custom verb', () => {
        render(<ChoiceInfo source={{ x: { choose: 2, from: ['a', 'b'] } }} config={{ field: 'x', label: 'X', verb: 'Pick' }} />);
        expect(document.body.textContent).toContain('Pick 2 from a, b');
    });
});

describe('ChoiceGroup', () => {
    const config = { field: 'proficiency_choices', label: 'Proficiencies' };

    it('renders one line per entry', () => {
        render(
            <ChoiceGroup
                source={{
                    proficiency_choices: [
                        { choose: 3, from: ['Light Armor', 'Medium Armor'] },
                        { choose: 2, from: ['Simple Weapons'] },
                    ],
                }}
                config={config}
            />
        );
        expect(screen.getByText(/Proficiencies/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('Choose 3 from Light Armor, Medium Armor');
        expect(document.body.textContent).toContain('Choose 2 from Simple Weapons');
    });

    it('returns null for an empty or non-array field', () => {
        const absent = render(<ChoiceGroup source={{}} config={config} />);
        expect(absent.container.firstChild).toBeNull();

        const empty = render(<ChoiceGroup source={{ proficiency_choices: [] }} config={config} />);
        expect(empty.container.firstChild).toBeNull();
    });

    it('gives every entry a distinct key (no React duplicate-key warning)', () => {
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        render(
            <ChoiceGroup
                source={{
                    proficiency_choices: [
                        { choose: 1, from: ['A'] },
                        { choose: 1, from: ['B'] },
                    ],
                }}
                config={config}
            />
        );
        expect(document.body.textContent).toContain('Choose 1 from A');
        expect(document.body.textContent).toContain('Choose 1 from B');
        expect(errors).not.toHaveBeenCalled();
        errors.mockRestore();
    });
});

describe('DiceInfo', () => {
    it('renders the 5e shape from a field', () => {
        render(
            <DiceInfo
                source={{ martial_arts: { dice_count: 1, dice_value: 8 } }}
                config={{ field: 'martial_arts', label: 'Martial Arts' }}
            />
        );
        expect(screen.getByText(/Martial Arts/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('1d8');
    });

    it('renders the 2024 energy shape via key overrides', () => {
        render(
            <DiceInfo
                source={{ energy: { energy_die_num: 4, energy_die_type: 6 } }}
                config={{ field: 'energy', label: 'Energy', countKey: 'energy_die_num', valueKey: 'energy_die_type' }}
            />
        );
        expect(document.body.textContent).toContain('4d6');
    });

    it('renders from the source itself when no field is given', () => {
        render(<DiceInfo source={{ dice_count: 2, dice_value: 6 }} config={{ label: 'Sneak Attack' }} />);
        expect(document.body.textContent).toContain('2d6');
    });

    it('returns null when the dice object is missing or incomplete', () => {
        const absent = render(<DiceInfo source={{}} config={{ field: 'x', label: 'X' }} />);
        expect(absent.container.firstChild).toBeNull();

        const incomplete = render(<DiceInfo source={{ x: {} }} config={{ field: 'x', label: 'X' }} />);
        expect(incomplete.container.firstChild).toBeNull();
    });

    it('omits the label when none is given', () => {
        const { container } = render(<DiceInfo source={{ dice_count: 1, dice_value: 4 }} config={{}} />);
        expect(container.textContent).toBe('1d4');
    });
});

describe('TableInfo', () => {
    it('renders a roll/effect table', () => {
        render(
            <TableInfo
                source={{ wild_magic_surge_table: [{ min: 1, max: 1, effect: 'Burst of chaotic energy' }] }}
                config={{ field: 'wild_magic_surge_table', label: 'Wild Magic Surge' }}
            />
        );
        expect(screen.getByText(/Wild Magic Surge/)).toBeInTheDocument();
        expect(screen.getByText('Burst of chaotic energy')).toBeInTheDocument();
    });

    it('renders a { roll_range, effect } table with auto-derived columns', () => {
        render(
            <TableInfo
                source={{ table_effects: [{ roll_range: '01-10', effect: 'Aberrations' }] }}
                config={{ field: 'table_effects' }}
            />
        );
        expect(screen.getByText('roll_range')).toBeInTheDocument();
        expect(screen.getByText('Aberrations')).toBeInTheDocument();
    });

    it('renders a keyed map as a two-column table', () => {
        render(
            <TableInfo
                source={{ upcast_at_slot_level: { 1: '1 target', 2: '2 targets' } }}
                config={{ field: 'upcast_at_slot_level', label: 'Upcast' }}
            />
        );
        expect(screen.getByText('1')).toBeInTheDocument();
        expect(screen.getByText('1 target')).toBeInTheDocument();
    });

    it('sanitises cell values that contain markup', () => {
        const { container } = render(
            <TableInfo source={{ rows: [{ a: '<strong>bold</strong>' }] }} config={{ field: 'rows' }} />
        );
        expect(container.querySelector('strong')).toBeInTheDocument();
    });

    it('returns null for absent, empty or non-table values', () => {
        const absent = render(<TableInfo source={{}} config={{ field: 'x' }} />);
        expect(absent.container.firstChild).toBeNull();

        const empty = render(<TableInfo source={{ x: [] }} config={{ field: 'x' }} />);
        expect(empty.container.firstChild).toBeNull();

        const emptyMap = render(<TableInfo source={{ x: {} }} config={{ field: 'x' }} />);
        expect(emptyMap.container.firstChild).toBeNull();
    });

    it('uses declared columns when given', () => {
        render(
            <TableInfo
                source={{ rows: [{ roll_range: '01-10', effect: 'x', internal: 'hidden' }] }}
                config={{ field: 'rows', columns: [{ key: 'roll_range', header: 'Roll' }, { key: 'effect', header: 'Effect' }] }}
            />
        );
        expect(screen.getByText('Roll')).toBeInTheDocument();
        expect(screen.queryByText('hidden')).not.toBeInTheDocument();
    });
});
