// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Maneuver2024 from './Maneuver2024';

const NOOP = () => { };

// Renders one card and exposes its scoped text so a test can render more than one
// card without assertions bleeding across renders.
const renderManeuver = (maneuver, expand = true) => {
    const view = render(<Maneuver2024 maneuver={maneuver} expand={expand} onExpand={NOOP} />);
    return { ...view, text: () => view.container.textContent };
};

describe('Maneuver2024', () => {
    it('renders nothing without a maneuver', () => {
        const { container } = render(<Maneuver2024 maneuver={null} expand={false} onExpand={NOOP} />);
        expect(container.firstChild).toBeNull();
    });

    it('keys the card on the slugified name', () => {
        // The data file has no `index` on any of the 20 maneuvers — the slug is the
        // deep-link target the parent resolves ?index= against.
        const { container } = renderManeuver({ name: "Commander's Strike", description: 'd' });
        expect(container.firstChild.id).toBe('commanders-strike');
    });

    it('shows the description and details when expanded, and hides them when collapsed', () => {
        const expanded = renderManeuver({ name: 'Ambush', description: 'Expend a die to add it to a Stealth check.' });
        expect(expanded.text()).toContain('Expend a die to add it to a Stealth check.');

        const collapsed = renderManeuver({ name: 'Ambush', description: 'Expend a die to add it to a Stealth check.' }, false);
        expect(collapsed.text()).toContain('Ambush');
        expect(collapsed.text()).not.toContain('Expend a die');
    });

    it('maps machine tokens to prose instead of printing raw tokens', () => {
        const { text } = renderManeuver({
            name: 'Trip Attack',
            description: 'd',
            actionType: 'attack_rider',
            trigger: 'melee_damage_taken',
            dieExpression: 'superiority_die',
            sizeLimit: 'large_or_smaller',
            duration: 'until_start_of_next_turn',
        });
        expect(text()).toContain('Attack rider');
        expect(text()).toContain('Melee damage taken');
        expect(text()).toContain('Superiority Die');
        expect(text()).toContain('Large or smaller');
        expect(text()).toContain('Until start of next turn');
        expect(text()).not.toContain('attack_rider');
        expect(text()).not.toContain('melee_damage_taken');
        expect(text()).not.toContain('superiority_die');
        expect(text()).not.toContain('large_or_smaller');
        expect(text()).not.toContain('until_start_of_next_turn');
    });

    it('normalises both range spellings to "N ft."', () => {
        const underscored = renderManeuver({ name: 'Pushing Attack', description: 'd', range: '30_ft' });
        expect(underscored.text()).toContain('30 ft.');
        expect(underscored.text()).not.toContain('30_ft');

        const spaced = renderManeuver({ name: 'Rally', description: 'd', range: '8 ft' });
        expect(spaced.text()).toContain('8 ft.');
    });

    it('renders boolean flags as Yes/No — never signed — and omits absent ones', () => {
        // damageBonus, initiativeBonus and movement are booleans; asPlus(true) would print "true".
        const flagged = renderManeuver({ name: 'Riposte', description: 'd', damageBonus: true, initiativeBonus: false });
        expect(flagged.text()).toContain('Damage Bonus:');
        expect(flagged.text()).toContain('Applies to Initiative:');
        expect(flagged.text()).toContain('Yes');
        expect(flagged.text()).toContain('No');
        expect(flagged.text()).not.toContain('+true');

        const plain = renderManeuver({ name: 'Parry', description: 'd' });
        expect(plain.text()).not.toContain('Damage Bonus:');
        expect(plain.text()).not.toContain('Applies to Initiative:');
    });

    it('renders an expression string without signing it', () => {
        const { text } = renderManeuver({ name: 'Rally', description: 'd', extraHpExpression: 'fighter_level / 2' });
        expect(text()).toContain('fighter_level / 2');
        expect(text()).not.toContain('+fighter_level');
    });

    it('renders list fields as comma-joined prose', () => {
        const { text } = renderManeuver({
            name: 'Tactical Assessment',
            description: 'd',
            skills: ['History', 'Insight'],
            modifierAbility: ['STR', 'DEX'],
        });
        expect(text()).toContain('History, Insight');
        expect(text()).toContain('STR, DEX');
    });

    it('collapses an identical saveType and saveAbility, keeps both when they differ', () => {
        // All five real saves carry saveType === saveAbility, so printing both read as "Save: STR STR".
        const same = renderManeuver({ name: 'Trip Attack', description: 'd', saveType: 'STR', saveAbility: 'STR' });
        expect(same.text()).toContain('Save:');
        expect(same.text()).not.toContain('STR STR');

        const differ = renderManeuver({ name: 'X', description: 'd', saveType: 'Constitution', saveAbility: 'STR' });
        expect(differ.text()).toContain('Constitution STR');
    });

    it('renders a reaction block only when a reaction field is present', () => {
        const withReaction = renderManeuver({
            name: 'Riposte',
            description: 'd',
            reactionEffect: 'melee_attack_reaction',
            reactionSaveType: 'DEX',
            reactionDuration: 'until_start_of_next_turn',
            reactionRange: '5_ft',
        });
        expect(withReaction.text()).toContain('Reaction');
        expect(withReaction.text()).toContain('Melee attack reaction');
        expect(withReaction.text()).toContain('5 ft.');
        expect(withReaction.text()).toContain('Until start of next turn');

        const without = renderManeuver({ name: 'Ambush', description: 'd' });
        expect(without.text()).not.toContain('Reaction');
    });

    it('renders a numeric value of zero', () => {
        // Value uses an explicit undefined/null check, so 0 must still render —
        // a truthy check would silently drop it.
        const { text } = renderManeuver({ name: 'Menacing Attack', description: 'd', value: 0 });
        expect(text()).toContain('Value:');
        expect(text()).toContain('0');
    });

    // Regression (F8 class, 2026-12-13 wave 2): onExpand is optional — the parent
    // notification must never throw when the prop is omitted. Maneuver2024 is fully
    // controlled (isExpanded = expand prop), so with the prop omitted both header
    // toggle paths (mouse click and the shared cardToggleProps keyboard contract)
    // are silent no-ops: the card stays collapsed and expansion remains
    // parent-driven. Pre-fix this threw TypeError: onExpand is not a function.
    it('does not throw on click or keyboard with no onExpand prop; card stays collapsed (controlled)', () => {
        const { container } = render(
            <Maneuver2024 maneuver={{ name: 'Ambush', description: 'Expend a die to add it to a Stealth check.' }} expand={false} />,
        );
        const toggle = screen.getByText('Ambush').closest('[role="button"]');

        expect(() => fireEvent.click(toggle)).not.toThrow();
        expect(container.textContent).toContain('Ambush');
        expect(container.textContent).not.toContain('Expend a die');
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
        expect(container.textContent).not.toContain('Expend a die');
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });
});
