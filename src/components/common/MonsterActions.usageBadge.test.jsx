import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import MonsterActions from './MonsterActions';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// Regression for bug-monster-usage-badge-duplication: the printed stat-block convention embeds
// the usage in the action name ("Acid Breath (Recharge 5-6)"), so the badge must suppress a part
// the name already states — while a bare name ("Lightning Breath") still renders its badge.
describe('MonsterActions UsageBadge name-embedded suppression', () => {
    const createAction = (overrides = {}) => ({
        name: 'Longsword',
        usage: null,
        recharge: null,
        renderDescription: vi.fn(() => ({ __html: 'Breath weapon.' })),
        ...overrides,
    });

    const renderAction = (action) => {
        const monster = { actions: [action], traits: [], lairActions: { actions: [] } };
        const { container } = render(<MonsterActions monster={monster} />);
        // The badge renders `<span>&nbsp;(...)</span>` — normalize U+00A0 so the
        // assertions below can use ordinary spaces.
        return container.textContent.replace(/\u00a0/g, ' ');
    };

    it('suppresses a recharge the name already embeds', () => {
        const text = renderAction(createAction({ name: 'Acid Breath (Recharge 5-6)', recharge: '5-6' }));
        expect(text).toContain('Acid Breath (Recharge 5-6):');
        expect(text.match(/Recharge 5-6/g)).toHaveLength(1);
    });

    it('still renders the recharge badge for a bare name (control)', () => {
        const text = renderAction(createAction({ name: 'Lightning Breath', recharge: '5-6' }));
        expect(text).toContain('Lightning Breath (Recharge 5-6):');
    });

    it('suppresses a string usage the name already embeds', () => {
        const text = renderAction(createAction({ name: 'Dominate Mind (2/Day)', usage: '2/Day' }));
        expect(text).toContain('Dominate Mind (2/Day):');
        expect(text.match(/2\/Day/g)).toHaveLength(1);
    });

    it('still renders a string usage badge for a bare name (control)', () => {
        const text = renderAction(createAction({ name: 'Deathly Wail', usage: '1/Day' }));
        expect(text).toContain('Deathly Wail (1/Day):');
    });

    it('suppresses only the stated part of a usage+recharge combination', () => {
        // Per-part check: the name embeds the usage only, so the recharge badge stays.
        const text = renderAction(createAction({ name: 'Tail Sweep (3/Day)', usage: '3/Day', recharge: '5-6' }));
        expect(text).toContain('Tail Sweep (3/Day) (Recharge 5-6):');
    });

    it('renders the badge for an object recharge-on-roll usage the name does not embed', () => {
        const text = renderAction(createAction({
            name: 'Frightful Presence',
            usage: { type: 'recharge on roll', min_value: 5 },
        }));
        expect(text).toContain('Frightful Presence (Recharge 5-6):');
    });
});