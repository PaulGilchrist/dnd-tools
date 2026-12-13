// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import MonsterActions from './MonsterActions';

// Regression for bug-monster-usage-badge-duplication: the printed stat-block convention embeds
// the usage in the action name ("Acid Breath (Recharge 5-6)"), so the badge must suppress a part
// the name already states — while a bare name ("Lightning Breath") still renders its badge.
// formatUsage / isAlreadyDescribed are unit-tested in src/utils/monsterActionDetails.test.js;
// this file proves the badge's suppression discipline end-to-end through the component.
describe('MonsterActions UsageBadge name-embedded suppression', () => {
    const renderAction = (action) => {
        const monster = {
            actions: [{ usage: null, recharge: null, renderDescription: () => ({ __html: 'Breath weapon.' }), ...action }],
            traits: [],
            lairActions: { actions: [] },
        };
        const { container } = render(<MonsterActions monster={monster} />);
        // The badge renders `<span>&nbsp;(...)</span>` — normalize U+00A0 so the
        // assertions below can use ordinary spaces.
        return container.textContent.replace(/\u00a0/g, ' ');
    };

    it.each([
        {
            label: 'suppresses a recharge the name already embeds',
            action: { name: 'Acid Breath (Recharge 5-6)', recharge: '5-6' },
            expected: 'Acid Breath (Recharge 5-6):',
            once: /Recharge 5-6/g,
        },
        {
            label: 'still renders the recharge badge for a bare name',
            action: { name: 'Lightning Breath', recharge: '5-6' },
            expected: 'Lightning Breath (Recharge 5-6):',
            once: /Recharge 5-6/g,
        },
        {
            label: 'suppresses a string usage the name already embeds',
            action: { name: 'Dominate Mind (2/Day)', usage: '2/Day' },
            expected: 'Dominate Mind (2/Day):',
            once: /2\/Day/g,
        },
        {
            label: 'still renders a string usage badge for a bare name',
            action: { name: 'Deathly Wail', usage: '1/Day' },
            expected: 'Deathly Wail (1/Day):',
            once: /1\/Day/g,
        },
        {
            label: 'suppresses only the stated part of a usage+recharge combination',
            action: { name: 'Tail Sweep (3/Day)', usage: '3/Day', recharge: '5-6' },
            expected: 'Tail Sweep (3/Day) (Recharge 5-6):',
            once: /Recharge 5-6/g,
        },
        {
            label: 'renders the badge for an object recharge-on-roll usage the name does not embed',
            action: { name: 'Frightful Presence', usage: { type: 'recharge on roll', min_value: 5 } },
            expected: 'Frightful Presence (Recharge 5-6):',
            once: /Recharge 5-6/g,
        },
    ])('$label', ({ action, expected, once }) => {
        const text = renderAction(action);
        expect(text).toContain(expected);
        // Exactly one occurrence: the suppression must remove the duplicate without
        // ever removing the part itself (the bare-name rows fail if suppression is
        // over-eager, the embedded rows fail if it never fires).
        expect(text.match(once)).toHaveLength(1);
    });
});