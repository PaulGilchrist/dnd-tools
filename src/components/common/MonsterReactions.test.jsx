// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterReactions from './MonsterReactions';

// UsageBadge formatting/suppression is covered by MonsterActions.usageBadge.test.jsx and the
// monsterActionFormat unit tests; clause building by src/utils/monsterActionDetails.test.js.
// This file owns what only the component wiring proves: the empty guard, per-reaction
// name/trigger/description rendering, and the usage-vs-uses sentinel fix reaching the page.
describe('MonsterReactions', () => {
    const createReaction = (overrides = {}) => ({
        name: 'Fire Breath',
        trigger: 'A creature moves within 15 feet',
        renderDescription: () => ({ __html: '10 fire damage' }),
        ...overrides,
    });

    const createMonster = (overrides = {}) => ({
        reactions: [createReaction()],
        ...overrides,
    });

    it('renders nothing when the monster or its reactions are missing or empty', () => {
        const cases = [
            { label: 'null monster', monster: null },
            { label: 'no reactions key', monster: {} },
            { label: 'empty reactions', monster: { reactions: [] } },
        ];
        cases.forEach(({ label, monster }) => {
            const { container, unmount } = render(<MonsterReactions monster={monster} />);
            expect(container.firstChild, label).toBeNull();
            unmount();
        });
    });

    it('renders name, trigger, and description for every reaction', () => {
        const monster = createMonster({
            reactions: [
                createReaction({ name: 'Reaction 1' }),
                createReaction({ name: 'Reaction 2' }),
            ],
        });
        render(<MonsterReactions monster={monster} />);
        expect(screen.getByText(/Reaction 1/)).toBeInTheDocument();
        expect(screen.getByText(/Reaction 2/)).toBeInTheDocument();
        expect(screen.getAllByText(/A creature moves within 15 feet/)).toHaveLength(2);
        expect(screen.getAllByText(/10 fire damage/)).toHaveLength(2);
    });

    it('renders a reaction that has only a name — no trigger, no description', () => {
        const monster = createMonster({
            reactions: [createReaction({ trigger: null, renderDescription: null })],
        });
        const { container } = render(<MonsterReactions monster={monster} />);
        expect(screen.getByText(/Fire Breath/)).toBeInTheDocument();
        expect(container.textContent).not.toContain('fire damage');
    });

    // bug-monster-reactions-usage-sentinel regression: the reactions section never rendered
    // UsageBadge, so the machine-readable `uses` sentinel reached the page ("Uses: 999" on 33
    // at-will reactions) while the human-readable `usage` ("At Will") was shown nowhere.
    // The badge now owns `usage`, exactly like MonsterActions — in both data shapes.
    it('renders the usage badge for string and object usage, never the uses sentinel', () => {
        const monster = createMonster({
            reactions: [
                createReaction({ name: 'Parry', usage: 'At Will', uses: 999, maxUses: 999 }),
                createReaction({ name: 'Counterspell', usage: { type: 'per day', times: 1 }, uses: 1 }),
            ],
        });
        const { container } = render(<MonsterReactions monster={monster} />);
        expect(container.textContent).toContain('(At Will)');
        expect(container.textContent).toContain('(1/Day)');
        expect(container.textContent).not.toContain('999');
        expect(container.textContent).not.toContain('Uses: 1');
    });

    // The one uses-only reaction in the data (sphinx-of-wonder "Burst of Ingenuity") must keep
    // rendering its count — there is no badge text to replace it.
    it('still renders the uses clause when there is no usage', () => {
        const monster = createMonster({
            reactions: [createReaction({ name: 'Burst of Ingenuity', uses: 2 })],
        });
        const { container } = render(<MonsterReactions monster={monster} />);
        expect(container.textContent).toContain('Uses: 2');
    });

    // Regression pin (tidy-up 20/22): the adapters pass non-objects through untouched
    // (normalizeAction returns strings as-is), so a legacy prose STRING reaction can arrive.
    // Before the fix `{reaction.name}` was undefined for a string, collapsing the row
    // to a bare ':' line. Same shape handling as MonsterActions: render the string as the name.
    it('renders a legacy prose string entry as its text, not a bare-colon line', () => {
        render(
            <MonsterReactions
                monster={createMonster({ reactions: ['The beast makes one attack against a creature that moves away.'] })}
            />
        );
        expect(screen.getByText(/The beast makes one attack/)).toBeInTheDocument();
        // No row may consist of a name-less bare ':' (what the undefined .name used to render).
        expect(screen.queryByText(/^:$/)).not.toBeInTheDocument();
    });
});
