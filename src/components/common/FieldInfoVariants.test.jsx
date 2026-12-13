// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import { ChoiceInfo, ChoiceGroup, DiceInfo, TableInfo } from './FieldInfoVariants';

describe('ChoiceInfo', () => {
    it('renders a labelled choose-from list', () => {
        const { container } = render(
            <ChoiceInfo
                source={{ language_choices: { choose: 1, from: ['Celestial', 'Draconic'] } }}
                config={{ field: 'language_choices', label: 'Languages' }}
            />
        );
        expect(container.textContent).toContain('Languages');
        expect(container.textContent).toContain('Choose 1 from Celestial, Draconic');
    });

    it('returns null when the field is absent or malformed', () => {
        const absent = render(<ChoiceInfo source={{}} config={{ field: 'x', label: 'X' }} />);
        expect(absent.container.firstChild).toBeNull();

        const malformed = render(<ChoiceInfo source={{ x: { choose: 1 } }} config={{ field: 'x', label: 'X' }} />);
        expect(malformed.container.firstChild).toBeNull();

        const empty = render(<ChoiceInfo source={{ x: { choose: 1, from: [] } }} config={{ field: 'x', label: 'X' }} />);
        expect(empty.container.firstChild).toBeNull();
    });

    it('omits the count when choose is absent and honours a custom verb', () => {
        const { container } = render(
            <ChoiceInfo source={{ x: { from: ['a', 'b'] } }} config={{ field: 'x', label: 'X', verb: 'Pick' }} />
        );
        expect(container.textContent).toContain('Pick from a, b');
    });

    it('applies a transform to the from list and renders no heading when label is omitted', () => {
        const { container } = render(
            <ChoiceInfo
                source={{ x: { choose: 2, from: ['A: Fire Bolt', 'A: Chill Touch'] } }}
                config={{ field: 'x', transform: (from) => from.map((option) => option.split(': ')[1]) }}
            />
        );
        expect(container.textContent).toContain('Choose 2 from Fire Bolt, Chill Touch');
        expect(container.querySelector('b')).toBeNull();
    });
});

describe('ChoiceGroup', () => {
    const config = { field: 'proficiency_choices', label: 'Proficiencies' };

    it('renders one line per entry', () => {
        const { container } = render(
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
        expect(container.textContent).toContain('Proficiencies');
        expect(container.textContent).toContain('Choose 3 from Light Armor, Medium Armor');
        expect(container.textContent).toContain('Choose 2 from Simple Weapons');
    });

    it('returns null for an absent or empty field', () => {
        const absent = render(<ChoiceGroup source={{}} config={config} />);
        expect(absent.container.firstChild).toBeNull();

        const empty = render(<ChoiceGroup source={{ proficiency_choices: [] }} config={config} />);
        expect(empty.container.firstChild).toBeNull();
    });

    it('renders distinct entries without React duplicate-key warnings', () => {
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { container } = render(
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
        // Content assertions guard against the test passing vacuously if nothing rendered.
        expect(container.textContent).toContain('Choose 1 from A');
        expect(container.textContent).toContain('Choose 1 from B');
        expect(errors).not.toHaveBeenCalled();
        errors.mockRestore();
    });

    it('renders entries that share the same from list without React duplicate-key warnings', () => {
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { container } = render(
            <ChoiceGroup
                source={{
                    proficiency_choices: [
                        { choose: 1, from: ['Feather Fall'] },
                        { choose: 2, from: ['Feather Fall'] },
                    ],
                }}
                config={config}
            />
        );
        // Exact per-line assertions guard against one entry silently dropping when keys collide.
        const lines = container.firstElementChild.querySelectorAll(':scope > div');
        expect(lines).toHaveLength(2);
        expect(lines[0].textContent).toBe('Choose 1 from Feather Fall');
        expect(lines[1].textContent).toBe('Choose 2 from Feather Fall');
        expect(errors).not.toHaveBeenCalled();
        errors.mockRestore();
    });
});

describe('DiceInfo', () => {
    it('renders the 5e shape from a field', () => {
        const { container } = render(
            <DiceInfo
                source={{ martial_arts: { dice_count: 1, dice_value: 8 } }}
                config={{ field: 'martial_arts', label: 'Martial Arts' }}
            />
        );
        expect(container.textContent).toContain('Martial Arts');
        expect(container.textContent).toContain('1d8');
    });

    it('renders the 2024 energy shape via key overrides', () => {
        const { container } = render(
            <DiceInfo
                source={{ energy: { energy_die_num: 4, energy_die_type: 6 } }}
                config={{ field: 'energy', label: 'Energy', countKey: 'energy_die_num', valueKey: 'energy_die_type' }}
            />
        );
        expect(container.textContent).toContain('4d6');
    });

    it('renders from the source itself when no field is given, with or without a label', () => {
        const labeled = render(<DiceInfo source={{ dice_count: 2, dice_value: 6 }} config={{ label: 'Sneak Attack' }} />);
        expect(labeled.container.textContent).toContain('Sneak Attack');
        expect(labeled.container.textContent).toContain('2d6');

        const unlabeled = render(<DiceInfo source={{ dice_count: 1, dice_value: 4 }} config={{}} />);
        expect(unlabeled.container.textContent).toBe('1d4');
    });

    it('returns null when the dice object is missing or incomplete', () => {
        const absent = render(<DiceInfo source={{}} config={{ field: 'x', label: 'X' }} />);
        expect(absent.container.firstChild).toBeNull();

        const incomplete = render(<DiceInfo source={{ x: {} }} config={{ field: 'x', label: 'X' }} />);
        expect(incomplete.container.firstChild).toBeNull();
    });

    it('renders nothing for a count-only shape and keeps the bare "d6" shorthand (item 17/22)', () => {
        // Tidy-up item 17/22 (run1#139): { dice_count } alone used to render the malformed
        // "2d" (empty value after the d) because the old guard only bailed when BOTH keys
        // were missing. Per the asDicePair totality contract (item 15/22) a die size is
        // mandatory: the malformed shape renders nothing, while bare "d6" — standard D&D
        // shorthand for "1d6" — stays valid and renders.
        const countOnly = render(
            <DiceInfo source={{ x: { dice_count: 2 } }} config={{ field: 'x', label: 'X' }} />
        );
        expect(countOnly.container.firstChild).toBeNull();
        expect(countOnly.container.textContent).not.toContain('2d');

        // Same adjudication through custom key spellings (the 2024 energy shape).
        const energyCountOnly = render(
            <DiceInfo
                source={{ e: { energy_die_num: 4 } }}
                config={{ field: 'e', countKey: 'energy_die_num', valueKey: 'energy_die_type' }}
            />
        );
        expect(energyCountOnly.container.firstChild).toBeNull();

        // Value-only shorthand must survive the fix (labelled and unlabelled).
        const valueOnly = render(
            <DiceInfo source={{ x: { dice_value: 6 } }} config={{ field: 'x', label: 'X' }} />
        );
        expect(valueOnly.container.textContent).toContain('d6');
        expect(valueOnly.container.textContent).toContain('X');

        const valueOnlyBare = render(<DiceInfo source={{ dice_value: 6 }} config={{}} />);
        expect(valueOnlyBare.container.textContent).toBe('d6');
    });
});

describe('TableInfo', () => {
    it('renders a { min, max, effect } table', () => {
        const { container } = render(
            <TableInfo
                source={{ wild_magic_surge_table: [{ min: 1, max: 1, effect: 'Burst of chaotic energy' }] }}
                config={{ field: 'wild_magic_surge_table', label: 'Wild Magic Surge' }}
            />
        );
        expect(container.textContent).toContain('Wild Magic Surge');
        expect(container.textContent).toContain('Burst of chaotic energy');
    });

    it('auto-derives columns from the row keys when none are declared', () => {
        const { container } = render(
            <TableInfo source={{ table_effects: [{ roll_range: '01-10', effect: 'Aberrations' }] }} config={{ field: 'table_effects' }} />
        );
        expect(within(container).getByText('roll_range')).toBeInTheDocument();
        expect(within(container).getByText('Aberrations')).toBeInTheDocument();
    });

    it('renders a keyed map as a two-column table', () => {
        const { container } = render(
            <TableInfo
                source={{ upcast_at_slot_level: { 1: '1 target', 2: '2 targets' } }}
                config={{ field: 'upcast_at_slot_level', label: 'Upcast' }}
            />
        );
        expect(within(container).getByText('1')).toBeInTheDocument();
        expect(within(container).getByText('1 target')).toBeInTheDocument();
    });

    it('sanitises cell markup: keeps allowed tags, drops disallowed ones', () => {
        const { container } = render(
            <TableInfo
                source={{ rows: [{ a: '<strong>bold</strong><script>window.hacked = 1</script>' }] }}
                config={{ field: 'rows' }}
            />
        );
        expect(container.querySelector('strong')).toBeInTheDocument();
        expect(container.querySelector('script')).toBeNull();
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
        const { container } = render(
            <TableInfo
                source={{ rows: [{ roll_range: '01-10', effect: 'x', internal: 'hidden' }] }}
                config={{ field: 'rows', columns: [{ key: 'roll_range', header: 'Roll' }, { key: 'effect', header: 'Effect' }] }}
            />
        );
        expect(within(container).getByText('Roll')).toBeInTheDocument();
        expect(within(container).queryByText('hidden')).not.toBeInTheDocument();
    });
});