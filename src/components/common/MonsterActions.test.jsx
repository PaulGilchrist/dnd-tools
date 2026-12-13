// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import MonsterActions from './MonsterActions';

// UsageBadge formatting/suppression is covered by MonsterActions.usageBadge.test.jsx and the
// monsterActionFormat unit tests; clause building by src/utils/monsterActionDetails.test.js.
// This file owns what only the component wiring proves: section selection, item shapes
// (object vs legacy string), name + description rendering, and the damage/save/conditional
// clauses reaching the page end-to-end.
describe('MonsterActions', () => {
    const createAction = (overrides = {}) => ({
        name: 'Longsword',
        usage: null,
        recharge: null,
        description: '',
        renderDescription: () => ({ __html: 'Melee Weapon Attack' }),
        ...overrides,
    });

    const createMonster = (overrides = {}) => ({
        actions: [createAction()],
        traits: [],
        lairActions: { actions: [] },
        ...overrides,
    });

    it('returns null for a missing monster, an empty section, or an unknown section type', () => {
        const cases = [
            { label: 'null monster', props: { monster: null } },
            { label: 'monster with no fields', props: { monster: {} } },
            { label: 'no actions', props: { monster: createMonster({ actions: [] }) } },
            { label: 'no traits', props: { monster: createMonster({ traits: [] }), sectionType: 'traits' } },
            { label: 'no bonus actions', props: { monster: createMonster({ bonusActions: [] }), sectionType: 'bonusActions' } },
            { label: 'no lair actions', props: { monster: createMonster({ lairActions: { actions: [] } }), sectionType: 'lairActions' } },
            { label: 'unknown section type', props: { monster: createMonster(), sectionType: 'spells' } },
        ];
        for (const { label, props } of cases) {
            const { container, unmount } = render(<MonsterActions {...props} />);
            expect(container.firstChild, label).toBeNull();
            unmount();
        }
    });

    it('renders the items of the selected section, defaulting to actions', () => {
        const cases = [
            {
                label: 'actions by default, every item rendered',
                props: {
                    monster: createMonster({
                        actions: [createAction({ name: 'Longsword' }), createAction({ name: 'Slash' })],
                    }),
                },
                // The description text proves the renderDescription wiring too.
                expected: ['Longsword', 'Slash', 'Melee Weapon Attack'],
            },
            {
                label: 'traits',
                props: { monster: createMonster({ traits: [createAction({ name: 'Darkvision' })] }), sectionType: 'traits' },
                expected: ['Darkvision'],
            },
            {
                label: 'bonus actions',
                props: { monster: createMonster({ bonusActions: [createAction({ name: 'Shape-Shift' })] }), sectionType: 'bonusActions' },
                expected: ['Shape-Shift'],
            },
            {
                label: 'lair actions as { actions: [...] }',
                props: { monster: createMonster({ lairActions: { actions: [createAction({ name: 'Earthquake' })] } }), sectionType: 'lairActions' },
                expected: ['Earthquake'],
            },
            {
                label: 'lair actions as a bare array (legacy shape)',
                props: { monster: createMonster({ lairActions: [createAction({ name: 'Earthquake' })] }), sectionType: 'lairActions' },
                expected: ['Earthquake'],
            },
            {
                label: 'string lair actions (legacy prose, no badge or details)',
                props: { monster: createMonster({ lairActions: { actions: ['<p>Flame Burst</p>'] } }), sectionType: 'lairActions' },
                expected: ['Flame Burst'],
            },
        ];
        for (const { label, props, expected } of cases) {
            const { container, unmount } = render(<MonsterActions {...props} />);
            const text = container.textContent;
            for (const fragment of expected) {
                expect(text, `${label}: ${fragment}`).toContain(fragment);
            }
            unmount();
        }
    });

    it('renders the 2024 recharge string, stripping a leading "Recharge" prefix', () => {
        // monsters.json carries bare values ("5-6"); the prefix strip is the defensive branch.
        const action = createAction({ name: 'Fire Breath', recharge: 'Recharge 5-6' });
        const { container } = render(<MonsterActions monster={createMonster({ actions: [action] })} />);
        expect(container.textContent).toContain('(Recharge 5-6)');
    });

    // Bug B1 regression. The old renderer printed
    //   Atk: +{attackBonus} ({damageDice || 'melee'}) — {damage || 'damage'}
    // from `damage_dice` / `damage`, keys that do not exist in monsters.json (0 of 1639 actions),
    // so EVERY attack on EVERY monster rendered "Atk: +4 (melee) — damage". The real keys are
    // damage_dice_primary / damage_type_primary.
    it('renders the real damage keys (bug B1)', () => {
        const action = createAction({
            name: 'Bite',
            attack_bonus: 5,
            damage_dice_primary: '2d6',
            damage_type_primary: 'piercing',
            reach: '5 ft.',
        });
        const { container } = render(<MonsterActions monster={createMonster({ actions: [action] })} />);

        expect(container.textContent).toContain('+5 to hit');
        expect(container.textContent).toContain('7 (2d6) piercing damage');
        expect(container.textContent).toContain('reach 5 ft.');
        expect(container.textContent).not.toContain('(melee)');
        expect(container.textContent).not.toContain('— damage');
    });

    it.each([
        {
            label: 'joins a secondary clause after a primary',
            action: {
                damage_dice_primary: '1d8', damage_type_primary: 'slashing',
                damage_dice_secondary: '1d4', damage_type_secondary: 'poison',
            },
            expected: ['4 (1d8) slashing damage', 'and 2 (1d4) poison damage'],
            absent: [],
        },
        {
            label: 'renders a lone secondary without a leading "and"',
            action: { damage_dice_secondary: '1d4', damage_type_secondary: 'poison' },
            expected: ['Hit: 2 (1d4) poison damage'],
            absent: ['Hit: and'],
        },
    ])('damage clauses: $label', ({ action: overrides, expected, absent }) => {
        const action = createAction({ name: 'Claw', ...overrides });
        const { container } = render(<MonsterActions monster={createMonster({ actions: [action] })} />);
        const text = container.textContent;
        for (const fragment of expected) expect(text).toContain(fragment);
        for (const fragment of absent) expect(text).not.toContain(fragment);
    });

    it('suppresses a clause the description already states', () => {
        const action = createAction({
            name: 'Talon',
            description: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target.',
            attack_bonus: 4,
            reach: '5 ft.',
        });
        const { container } = render(<MonsterActions monster={createMonster({ actions: [action] })} />);

        expect(container.textContent).not.toContain('+4 to hit');
        expect(container.textContent).not.toContain('reach 5 ft.');
    });

    it('renders conditional damage', () => {
        const action = createAction({
            name: 'Hammer Thrust',
            conditional_damage: {
                dice: '3d4', modifier: 2, damage_type: 'Slashing',
                condition: 'moved 30+ feet straight toward target immediately before the hit',
            },
        });
        const { container } = render(<MonsterActions monster={createMonster({ actions: [action] })} />);

        expect(container.textContent).toContain('or 9 (3d4 + 2) slashing damage');
        expect(container.textContent).toContain('if it moved 30+ feet');
    });

    it('displays save DC and effect', () => {
        const action = createAction({
            name: 'Poison Gas',
            save_dc: 13,
            save_type: 'Constitution',
            save_effect: '10 poison damage',
        });
        const { container } = render(<MonsterActions monster={createMonster({ actions: [action] })} />);

        expect(container.textContent).toContain('DC 13 Constitution saving throw');
        expect(container.textContent).toContain('10 poison damage');
    });
});