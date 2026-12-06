import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import Maneuver2024 from './Maneuver2024';

vi.mock('../../../../data/dataService', () => ({
    use2024Maneuvers: vi.fn(),
}));

const NOOP = () => { };

const renderManeuver = (maneuver, expand = true) => render(
    <Maneuver2024 maneuver={maneuver} expand={expand} onExpand={NOOP} />
);

const body = () => document.body.textContent;

describe('Maneuver2024', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('renders nothing without a maneuver', () => {
        const { container } = render(<Maneuver2024 maneuver={null} expand={false} onExpand={NOOP} />);
        expect(container.firstChild).toBeNull();
    });

    // The file has no `index` on any of the 20 maneuvers.
    it('keys the card on a slugified name', () => {
        renderManeuver({ name: "Commander's Strike", description: 'd' });
        expect(document.getElementById('commanders-strike')).toBeInTheDocument();
    });

    it('shows the description', () => {
        renderManeuver({ name: 'Ambush', description: 'Expend a die to add it to a Stealth check.' });
        expect(body()).toContain('Expend a die to add it to a Stealth check.');
    });

    it('renders no detail block when the body is collapsed', () => {
        renderManeuver({ name: 'Parry', description: 'd', actionType: 'reaction' }, false);
        expect(body()).not.toContain('Action:');
    });

    describe('machine tokens', () => {
        it('title-cases an actionType', () => {
            renderManeuver({ name: 'Trip Attack', description: 'd', actionType: 'attack_rider' });
            expect(body()).toContain('Attack rider');
            expect(body()).not.toContain('attack_rider');
        });

        it('title-cases a trigger', () => {
            renderManeuver({ name: 'Parry', description: 'd', trigger: 'melee_damage_taken' });
            expect(body()).toContain('Melee damage taken');
        });

        it('maps superiority_die to prose', () => {
            renderManeuver({ name: 'Ambush', description: 'd', dieExpression: 'superiority_die' });
            expect(body()).toContain('Superiority Die');
            expect(body()).not.toContain('superiority_die');
        });

        it('maps large_or_smaller', () => {
            renderManeuver({ name: 'Trip Attack', description: 'd', sizeLimit: 'large_or_smaller' });
            expect(body()).toContain('Large or smaller');
        });

        it('maps a duration token', () => {
            renderManeuver({ name: 'Commander\'s Strike', description: 'd', duration: 'until_start_of_next_turn' });
            expect(body()).toContain('Until start of next turn');
        });

        it('turns 30_ft into "30 ft."', () => {
            renderManeuver({ name: 'Pushing Attack', description: 'd', range: '30_ft' });
            expect(body()).toContain('30 ft.');
            expect(body()).not.toContain('30_ft');
        });

        it('leaves an already-spaced range alone', () => {
            renderManeuver({ name: 'Rally', description: 'd', range: '8 ft' });
            expect(body()).toContain('8 ft.');
        });
    });

    describe('booleans', () => {
        // damageBonus is a boolean on 9 maneuvers. Signing it would print "true".
        it('renders a true flag as Yes, not as a signed number', () => {
            renderManeuver({ name: 'Riposte', description: 'd', damageBonus: true });
            expect(body()).toContain('Damage Bonus:');
            expect(body()).toContain('Yes');
            expect(body()).not.toContain('+true');
        });

        it('renders a false flag as No', () => {
            renderManeuver({ name: 'Disarming Attack', description: 'd', damageBonus: false });
            expect(body()).toContain('No');
        });

        it('renders the initiative flag', () => {
            renderManeuver({ name: 'Ambush', description: 'd', initiativeBonus: true });
            expect(body()).toContain('Applies to Initiative:');
            expect(body()).toContain('Yes');
        });

        it('omits a flag that is absent entirely', () => {
            renderManeuver({ name: 'Parry', description: 'd' });
            expect(body()).not.toContain('Damage Bonus:');
            expect(body()).not.toContain('Applies to Initiative:');
        });
    });

    it('renders an expression string without signing it', () => {
        renderManeuver({ name: 'Rally', description: 'd', extraHpExpression: 'fighter_level / 2' });
        expect(body()).toContain('fighter_level / 2');
        expect(body()).not.toContain('+fighter_level');
    });

    it('renders a list of skills', () => {
        renderManeuver({ name: 'Tactical Assessment', description: 'd', skills: ['History', 'Insight'] });
        expect(body()).toContain('History, Insight');
    });

    // All five maneuvers that carry a save have saveType === saveAbility, so printing both read
    // as "Save: STR STR".
    it('collapses an identical saveType and saveAbility', () => {
        renderManeuver({ name: 'Trip Attack', description: 'd', saveType: 'STR', saveAbility: 'STR' });
        expect(body()).toContain('Save:');
        expect(body()).not.toContain('STR STR');
    });

    it('keeps both when they differ', () => {
        renderManeuver({ name: 'X', description: 'd', saveType: 'Constitution', saveAbility: 'STR' });
        expect(body()).toContain('Constitution STR');
    });

    it('renders modifierAbility as a list', () => {
        renderManeuver({ name: 'Parry', description: 'd', modifierAbility: ['STR', 'DEX'] });
        expect(body()).toContain('STR, DEX');
    });

    // Riposte is the only maneuver with a reaction block.
    describe('reaction block', () => {
        it('renders when any reaction field is present', () => {
            renderManeuver({
                name: 'Riposte',
                description: 'd',
                reactionEffect: 'melee_attack_reaction',
                reactionSaveType: 'DEX',
                reactionDuration: 'until_start_of_next_turn',
                reactionRange: '5_ft',
            });
            expect(body()).toContain('Reaction');
            expect(body()).toContain('Melee attack reaction');
            expect(body()).toContain('5 ft.');
        });

        it('is absent when no reaction field is present', () => {
            renderManeuver({ name: 'Ambush', description: 'd' });
            expect(body()).not.toContain('Reaction');
        });
    });

    it('renders a numeric value', () => {
        renderManeuver({ name: 'Menacing Attack', description: 'd', value: 15 });
        expect(body()).toContain('15');
    });

    it('renders the inflicted condition', () => {
        renderManeuver({ name: 'Trip Attack', description: 'd', conditionInflicted: 'Prone' });
        expect(body()).toContain('Prone');
    });
});