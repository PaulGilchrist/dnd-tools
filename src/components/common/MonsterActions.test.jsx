import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterActions from './MonsterActions';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('MonsterActions', () => {
    const createAction = (overrides = {}) => ({
        name: 'Longsword',
        usage: null,
        recharge: null,
        renderDescription: vi.fn(() => ({ __html: 'Melee Weapon Attack' })),
        ...overrides,
    });

    const createMonster = (overrides = {}) => ({
        actions: [createAction()],
        traits: [],
        lairActions: { actions: [] },
        ...overrides,
    });

    it('returns null when monster is not provided', () => {
        const { container } = render(<MonsterActions monster={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when no actions', () => {
        const monster = createMonster({ actions: [] });
        const { container } = render(<MonsterActions monster={monster} sectionType="actions" />);
        expect(container.firstChild).toBeNull();
    });

    it('displays actions by default', () => {
        const monster = createMonster();
        render(<MonsterActions monster={monster} />);
        expect(screen.getByText(/Longsword/)).toBeInTheDocument();
    });

    it('displays traits when sectionType is traits', () => {
        const trait = createAction({ name: 'Darkvision' });
        const monster = createMonster({ traits: [trait] });
        render(<MonsterActions monster={monster} sectionType="traits" />);
        expect(screen.getByText(/Darkvision/)).toBeInTheDocument();
    });

    it('displays bonus actions when sectionType is bonusActions', () => {
        const bonusAction = createAction({ name: 'Shape-Shift' });
        const monster = createMonster({ bonusActions: [bonusAction] });
        render(<MonsterActions monster={monster} sectionType="bonusActions" />);
        expect(screen.getByText(/Shape-Shift/)).toBeInTheDocument();
    });

    it('returns null when no bonus actions', () => {
        const monster = createMonster({ bonusActions: [] });
        const { container } = render(<MonsterActions monster={monster} sectionType="bonusActions" />);
        expect(container.firstChild).toBeNull();
    });

    it('displays lair actions when sectionType is lairActions', () => {
        const lairAction = createAction({ name: 'Earthquake' });
        const monster = createMonster({ lairActions: { actions: [lairAction] } });
        render(<MonsterActions monster={monster} sectionType="lairActions" />);
        expect(screen.getByText(/Earthquake/)).toBeInTheDocument();
    });

    // The legacy bare-array shape is still accepted so nothing regresses.
    it('accepts lairActions as a bare array', () => {
        const lairAction = createAction({ name: 'Earthquake' });
        const monster = createMonster({ lairActions: [lairAction] });
        render(<MonsterActions monster={monster} sectionType="lairActions" />);
        expect(screen.getByText(/Earthquake/)).toBeInTheDocument();
    });

    it('returns null when no lair actions', () => {
        const monster = createMonster({ lairActions: { actions: [] } });
        const { container } = render(<MonsterActions monster={monster} sectionType="lairActions" />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when no traits', () => {
        const monster = createMonster({ traits: [] });
        const { container } = render(<MonsterActions monster={monster} sectionType="traits" />);
        expect(container.firstChild).toBeNull();
    });

    it('displays recharge usage format for 5e', () => {
        const action = createAction({
            name: 'Light Ray',
            usage: { type: 'recharge on roll', min_value: 5 },
        });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);
        // Exactly one badge — UsageBadge owns `recharge`, the clause list no longer repeats it.
        expect(container.textContent).toContain('(Recharge 5-6)');
        expect(container.textContent.match(/Recharge 5-6/g)).toHaveLength(1);
    });

    it('displays per day usage format for 5e', () => {
        const action = createAction({
            name: 'Healing Word',
            usage: { type: 'per day', times: 3 },
        });
        const monster = createMonster({ actions: [action] });
        render(<MonsterActions monster={monster} />);
        expect(screen.getByText(/3\/Day/)).toBeInTheDocument();
    });

    // The 2024 data carries `usage` as a bare string as well as an object.
    it('displays a string usage value', () => {
        const action = createAction({ name: 'Innate Spellcasting', usage: '1/Day' });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);
        expect(container.textContent).toContain('1/Day');
    });

    it('displays 2024 recharge format', () => {
        const action = createAction({ name: 'Fire Breath', recharge: 'Recharge 5-6' });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);
        expect(container.textContent).toContain('(Recharge 5-6)');
    });

    it('displays custom 2024 recharge format', () => {
        const action = createAction({ name: 'Cold Breath', recharge: 'Recharge 6' });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);
        expect(container.textContent).toContain('(Recharge 6)');
    });

    // Bug B1 regression. The old renderer printed
    //   Atk: +{attackBonus} ({damageDice || 'melee'}) — {damage || 'damage'}
    // from `damage_dice` / `damage`, keys that do not exist in monsters.json (0 of 1639 actions),
    // so EVERY attack on EVERY monster rendered "Atk: +4 (melee) — damage". The real keys are
    // damage_dice_primary / damage_type_primary.
    it('renders the real damage keys (bug B1)', () => {
        const action = createAction({
            name: 'Bite',
            description: '',
            attack_bonus: 5,
            damage_dice_primary: '2d6',
            damage_type_primary: 'piercing',
            reach: '5 ft.',
        });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);

        expect(container.textContent).toContain('+5 to hit');
        expect(container.textContent).toContain('7 (2d6) piercing damage');
        expect(container.textContent).toContain('reach 5 ft.');
        expect(container.textContent).not.toContain('(melee)');
        expect(container.textContent).not.toContain('— damage');
    });

    it('renders a secondary damage clause after a primary', () => {
        const action = createAction({
            name: 'Multiattack',
            description: '',
            damage_dice_primary: '1d8',
            damage_type_primary: 'slashing',
            damage_dice_secondary: '1d4',
            damage_type_secondary: 'poison',
        });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);

        expect(container.textContent).toContain('4 (1d8) slashing damage');
        expect(container.textContent).toContain('and 2 (1d4) poison damage');
    });

    // A lone secondary must not read "Hit: and 1d4 poison damage".
    it('renders a lone secondary damage clause without a leading "and"', () => {
        const action = createAction({
            name: 'Poison Claw',
            description: '',
            damage_dice_secondary: '1d4',
            damage_type_secondary: 'poison',
        });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);

        expect(container.textContent).toContain('Hit: 2 (1d4) poison damage');
        expect(container.textContent).not.toContain('Hit: and');
    });

    it('suppresses a clause the description already states', () => {
        const action = createAction({
            name: 'Talon',
            description: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target.',
            attack_bonus: 4,
            reach: '5 ft.',
        });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);

        expect(container.textContent).not.toContain('+4 to hit');
        expect(container.textContent).not.toContain('reach 5 ft.');
    });

    it('renders hit conditions', () => {
        const action = createAction({
            name: 'Claw',
            description: '',
            hit_conditions: ['grappled', 'restrained'],
        });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);

        expect(container.textContent).toContain('Grappled and Restrained');
    });

    it('renders conditional damage', () => {
        const action = createAction({
            name: 'Hammer Thrust',
            description: '',
            conditional_damage: {
                dice: '3d4', modifier: 2, damage_type: 'Slashing',
                condition: 'moved 30+ feet straight toward target immediately before the hit',
            },
        });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);

        expect(container.textContent).toContain('or 9 (3d4 + 2) slashing damage');
        expect(container.textContent).toContain('if it moved 30+ feet');
    });

    it('displays save DC and effect', () => {
        const action = createAction({
            name: 'Poison Gas',
            description: '',
            save_dc: 13,
            save_type: 'Constitution',
            save_effect: '10 poison damage',
        });
        const monster = createMonster({ actions: [action] });
        const { container } = render(<MonsterActions monster={monster} />);

        expect(container.textContent).toContain('DC 13 Constitution saving throw');
        expect(container.textContent).toContain('10 poison damage');
    });

    it('handles action without usage or recharge', () => {
        const action = createAction({ name: 'Slash', usage: null, recharge: null });
        const monster = createMonster({ actions: [action] });
        render(<MonsterActions monster={monster} />);
        expect(screen.getByText(/Slash/)).toBeInTheDocument();
    });

    it('handles multiple actions', () => {
        const actions = [
            createAction({ name: 'Action 1' }),
            createAction({ name: 'Action 2' }),
            createAction({ name: 'Action 3' }),
        ];
        const monster = createMonster({ actions });
        render(<MonsterActions monster={monster} />);
        expect(screen.getByText(/Action 1/)).toBeInTheDocument();
        expect(screen.getByText(/Action 2/)).toBeInTheDocument();
        expect(screen.getByText(/Action 3/)).toBeInTheDocument();
    });

    it('handles monster without actions property', () => {
        const { container } = render(<MonsterActions monster={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('handles action without renderDescription', () => {
        const action = createAction({ renderDescription: null });
        const monster = createMonster({ actions: [action] });
        render(<MonsterActions monster={monster} />);
        expect(screen.getByText(/Longsword/)).toBeInTheDocument();
    });

    // Lair actions can still arrive as plain prose strings (the legacy shape).
    it('renders a string lair action', () => {
        const monster = createMonster({ lairActions: { actions: ['<p>Flame Burst</p>'] } });
        const { container } = render(<MonsterActions monster={monster} sectionType="lairActions" />);
        expect(container.textContent).toContain('Flame Burst');
    });
});