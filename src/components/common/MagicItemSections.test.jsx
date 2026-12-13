// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import {
    ChargeSystem,
    Damage,
    SavingThrows,
    Bonuses,
    AdvantageDisadvantage,
    Conditions,
    ResistancesImmunities,
    Curse,
    Sentience,
    Duration,
    ActionTypes,
    Properties,
    AttunementRequirements
} from './MagicItemSections';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

const stripHtml = (html) => html.replace(/<[^>]*>/g, '');

describe('MagicItemSections', () => {
    // SpellCasting and Bonuses are re-exported here from MagicItemSpellcasting.jsx and
    // MagicItemBonuses.jsx. SpellCasting is fully covered in MagicItemSpellcasting.test.jsx
    // (and its weaker duplicates were removed from this file); only the basics the
    // MagicItemBonuses.test.jsx header explicitly delegates here are kept below.
    const createMagicItem = (overrides = {}) => ({
        index: 'wand-of-fireball',
        name: 'Wand of Fireball',
        ...overrides,
    });

    const textOf = (ui) => stripHtml(render(ui).container.innerHTML);

    describe('ChargeSystem', () => {
        it('renders nothing without a chargeSystem', () => {
            const { container } = render(<ChargeSystem magicItem={createMagicItem()} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders every charge system field', () => {
            const { container } = render(
                <ChargeSystem magicItem={createMagicItem({
                    chargeSystem: {
                        total_charges: 10,
                        regain_type: '2d8 charges at dawn',
                        regain_formula: '2d8',
                        destroy_on_exhaust: true,
                        recovery_on_exhaust: true,
                    },
                })} />
            );
            const text = stripHtml(container.innerHTML);
            expect(text).toContain('Charge System:');
            expect(text).toContain('Has 10 charges');
            expect(text).toContain('Regains 2d8 charges at dawn');
            expect(text).toContain('(2d8)');
            expect(text).toContain('Destroyed when last charge expended');
            expect(text).toContain('Chance to recover charges');
            // Exact rendered markup: the exhaust warnings are real styled spans, not escaped text.
            expect(container.innerHTML).toBe(
                '<div><b>Charge System:</b> Has 10 charges Regains 2d8 charges at dawn (2d8) '
                + '<span class="text-danger">Destroyed when last charge expended</span> '
                + '<span class="text-success">Chance to recover charges when last charge expended</span></div>'
            );
        });

        it('renders the exhaust warnings as styled spans, not escaped markup', () => {
            // Regression (run1#35): the <span class="text-danger"> / <span class="text-success">
            // strings were pushed into a plain JSX child list, so React escaped them — users
            // literally saw the markup and the text-danger / text-success styling never applied.
            const { container } = render(
                <ChargeSystem magicItem={createMagicItem({
                    chargeSystem: { destroy_on_exhaust: true, recovery_on_exhaust: true },
                })} />
            );
            expect(container.innerHTML).not.toContain('&lt;');
            const danger = container.querySelector('.text-danger');
            expect(danger).not.toBeNull();
            expect(danger.textContent).toBe('Destroyed when last charge expended');
            const success = container.querySelector('.text-success');
            expect(success).not.toBeNull();
            expect(success.textContent).toBe('Chance to recover charges when last charge expended');
        });
    });

    describe('Damage', () => {
        it('renders nothing without a damage block', () => {
            const { container } = render(<Damage magicItem={createMagicItem()} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders damage dice, type and extra damage', () => {
            const text = textOf(
                <Damage magicItem={createMagicItem({
                    damage: { damage_dice: '2d8', damage_type: 'fire', extra_damage: '1d6 force' },
                })} />
            );
            expect(text).toContain('Damage: 2d8 fire');
            expect(text).toContain('Extra Damage: 1d6 force');
        });
    });

    describe('SavingThrows', () => {
        it.each([
            ['savingThrows is missing', {}],
            ['savingThrows is empty', { savingThrows: [] }],
        ])('renders nothing when %s', (_label, overrides) => {
            const { container } = render(<SavingThrows magicItem={createMagicItem(overrides)} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders each entry with its ability, skill and effects', () => {
            // Entry shapes seen in the data: Bag of Devouring carries a `skill` alongside
            // `ability`; Scroll of Protection carries only an `effect_on_success` (the old
            // code printed "DC 15 Charisma: undefined" when effect_on_fail was absent).
            const text = textOf(
                <SavingThrows magicItem={createMagicItem({
                    savingThrows: [
                        { dc: 13, ability: 'Dexterity', effect_on_fail: '10 fire damage' },
                        { dc: 15, ability: 'Strength', skill: 'Athletics', effect_on_success: 'half damage' },
                        { dc: 15, ability: 'Charisma', effect_on_success: 'ceases to be affected' },
                    ],
                })} />
            );
            expect(text).toContain('DC 13 Dexterity: 10 fire damage');
            expect(text).toContain('DC 15 Strength (Athletics)');
            expect(text).toContain('(Success: half damage)');
            expect(text).toContain('DC 15 Charisma');
            expect(text).toContain('ceases to be affected');
            expect(text).not.toContain('undefined');
        });
    });

    describe('Bonuses', () => {
        it('renders nothing without a bonuses block', () => {
            const { container } = render(<Bonuses magicItem={createMagicItem()} />);
            expect(container.firstChild).toBeNull();
        });

        it.each([
            ['attack_bonus', 3, 'Attack Bonus: +3'],
            ['damage_bonus', 3, 'Damage Bonus: +3'],
            ['ac_bonus', 1, 'AC Bonus: +1'],
            ['saving_throw_bonus', 2, 'Saving Throw Bonus: +2'],
            ['ability_check_bonus', 2, 'Ability Check Bonus: +2'],
        ])('renders %s as "%s"', (field, value, expected) => {
            const text = textOf(
                <Bonuses magicItem={createMagicItem({ bonuses: { [field]: value } })} />
            );
            expect(text).toContain(expected);
        });

        it('renders an ability score increase with its maximum', () => {
            const text = textOf(
                <Bonuses magicItem={createMagicItem({
                    bonuses: { ability_score_increase: { amount: 1, ability: 'Strength', maximum: 20 } },
                })} />
            );
            expect(text).toContain('Ability Score Increase: +1 to Strength');
            expect(text).toContain('max 20');
        });
    });

    describe('AdvantageDisadvantage', () => {
        it.each([
            ['advantageDisadvantage is missing', {}],
            ['both lists are empty', { advantageDisadvantage: { advantage_on: [], disadvantage_on: [] } }],
        ])('renders nothing when %s', (_label, overrides) => {
            const { container } = render(<AdvantageDisadvantage magicItem={createMagicItem(overrides)} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders advantage and disadvantage lists', () => {
            const text = textOf(
                <AdvantageDisadvantage magicItem={createMagicItem({
                    advantageDisadvantage: {
                        advantage_on: ['Stealth checks', 'Perception checks'],
                        disadvantage_on: ['Charisma checks'],
                    },
                })} />
            );
            expect(text).toContain('Advantage on: Stealth checks, Perception checks');
            expect(text).toContain('Disadvantage on: Charisma checks');
        });
    });

    describe('Conditions', () => {
        it.each([
            ['conditions is missing', {}],
            ['conditions is empty', { conditions: [] }],
        ])('renders nothing when %s', (_label, overrides) => {
            const { container } = render(<Conditions magicItem={createMagicItem(overrides)} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders the joined condition list', () => {
            const text = textOf(
                <Conditions magicItem={createMagicItem({ conditions: ['Poisoned', 'Blinded'] })} />
            );
            expect(text).toContain('Conditions: Poisoned, Blinded');
        });
    });

    describe('ResistancesImmunities', () => {
        it('renders nothing without resistances or immunities', () => {
            const { container } = render(<ResistancesImmunities magicItem={createMagicItem()} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders resistances and immunities', () => {
            const text = textOf(
                <ResistancesImmunities magicItem={createMagicItem({
                    resistances: ['fire', 'cold'],
                    immunities: ['poison'],
                })} />
            );
            expect(text).toContain('Resistances: fire, cold');
            expect(text).toContain('Immunities: poison');
        });
    });

    describe('Curse', () => {
        it('renders nothing without a curse block', () => {
            const { container } = render(<Curse magicItem={createMagicItem()} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders description and removal info', () => {
            const text = textOf(
                <Curse magicItem={createMagicItem({
                    curse: { description: 'Cannot remove the item', removal: 'Wish spell' },
                })} />
            );
            expect(text).toContain('Curse:');
            expect(text).toContain('Cannot remove the item');
            expect(text).toContain('Removal: Wish spell');
        });
    });

    describe('Sentience', () => {
        it('renders nothing without a sentience block', () => {
            const { container } = render(<Sentience magicItem={createMagicItem()} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders every sentience field', () => {
            const text = textOf(
                <Sentience magicItem={createMagicItem({
                    sentience: {
                        alignment: 'Chaotic Good',
                        intelligence: 10,
                        wisdom: 12,
                        charisma: 14,
                        darkvision: 120,
                        languages: ['Common', 'Elvish'],
                        personality: 'Friendly',
                        purpose: 'Protect its owner',
                        communication: 'Telepathy',
                    },
                })} />
            );
            expect(text).toContain('Alignment: Chaotic Good');
            expect(text).toContain('Intelligence: 10');
            expect(text).toContain('Wisdom: 12');
            expect(text).toContain('Charisma: 14');
            expect(text).toContain('Darkvision: 120 ft.');
            expect(text).toContain('Languages: Common, Elvish');
            expect(text).toContain('Personality: Friendly');
            expect(text).toContain('Purpose: Protect its owner');
            expect(text).toContain('Communication: Telepathy');
        });
    });

    describe('Duration', () => {
        it('renders nothing without a duration', () => {
            const { container } = render(<Duration magicItem={createMagicItem()} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders the duration', () => {
            const text = textOf(<Duration magicItem={createMagicItem({ duration: '1 hour' })} />);
            expect(text).toContain('Duration: 1 hour');
        });
    });

    describe('ActionTypes', () => {
        it.each([
            ['actionTypes is missing', {}],
            ['actionTypes is empty', { actionTypes: [] }],
        ])('renders nothing when %s', (_label, overrides) => {
            const { container } = render(<ActionTypes magicItem={createMagicItem(overrides)} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders the joined action type list', () => {
            const text = textOf(
                <ActionTypes magicItem={createMagicItem({ actionTypes: ['Action', 'Bonus Action'] })} />
            );
            expect(text).toContain('Action Types: Action, Bonus Action');
        });
    });

    describe('Properties', () => {
        it.each([
            ['properties is missing', {}],
            ['properties is empty', { properties: [] }],
        ])('renders nothing when %s', (_label, overrides) => {
            const { container } = render(<Properties magicItem={createMagicItem(overrides)} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders the joined property list', () => {
            const text = textOf(
                <Properties magicItem={createMagicItem({ properties: ['Ranged', 'Loading'] })} />
            );
            expect(text).toContain('Properties: Ranged, Loading');
        });
    });

    describe('AttunementRequirements', () => {
        it('renders nothing without attunement requirements', () => {
            const { container } = render(<AttunementRequirements magicItem={createMagicItem()} />);
            expect(container.firstChild).toBeNull();
        });

        it('renders the attunement requirement', () => {
            const text = textOf(
                <AttunementRequirements magicItem={createMagicItem({
                    attunementRequirements: 'Requires attunement by a wizard',
                })} />
            );
            expect(text).toContain('Attunement Requirement: Requires attunement by a wizard');
        });
    });
});