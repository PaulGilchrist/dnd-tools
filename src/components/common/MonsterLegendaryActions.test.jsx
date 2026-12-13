// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterLegendaryActions from './MonsterLegendaryActions';

// No htmlUtils mock: nothing in this component's import chain (MonsterActionDetails →
// monsterActionDetails/monsterActionFormat/fieldFormatters) imports it. The fake
// renderDescription functions below return { __html } directly.

describe('MonsterLegendaryActions', () => {
    // Real legendary-action shape: carries mechanical keys (mirrors the lich's Deathly Teleport /
    // aboleth's Lash in monsters.json — normalized by normalizeAction, which injects a
    // renderDescription function).
    const createRealAction = (overrides = {}) => ({
        name: 'Lash',
        delegates_to: 'Tentacle',
        damage_dice_primary: '2d6',
        renderDescription: vi.fn(() => ({ __html: 'The aboleth makes one Tentacle attack.' })),
        ...overrides,
    });

    // Pool-carrier pseudo-entry: raw keyset is exactly {name, uses, description} (71 of the 73
    // uses-carrying legendary items in monsters.json). Normalized, it also gets a renderDescription
    // function plus camelCase aliases whose values are undefined — both ignored structurally.
    const createPoolCarrier = (overrides = {}) => ({
        name: 'Legendary Action Uses: 3',
        uses: 3,
        description: 'The monster regains all expended uses at the start of its turns.',
        renderDescription: vi.fn(() => ({ __html: 'boilerplate' })),
        ...overrides,
    });

    const createMonster = (legendaryActions) => ({ legendaryActions });

    it.each([
        ['monster is null', null],
        ['monster has no legendaryActions', {}],
        ['legendaryActions is empty', { legendaryActions: [] }],
    ])('returns null when %s', (_label, monster) => {
        const { container } = render(<MonsterLegendaryActions monster={monster} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders a real legendary action with its detail clauses and no pool template', () => {
        // createRealAction carries no `uses` key, so no pool template may appear.
        render(<MonsterLegendaryActions monster={createMonster([createRealAction()])} />);
        expect(screen.getByText(/Lash/)).toBeInTheDocument();
        expect(screen.getByText(/Delegates to Tentacle/)).toBeInTheDocument();
        expect(screen.queryByText(/Monster can take/)).not.toBeInTheDocument();
    });

    it('replaces a pool carrier with the template sentence, suppresses its raw row, keeps real actions', () => {
        const monster = createMonster([
            createPoolCarrier(),
            createRealAction({ name: 'Claw Attack' }),
        ]);
        const { container } = render(<MonsterLegendaryActions monster={monster} />);
        expect(
            screen.getByText(/Monster can take 3 legendary actions, only one at a time/)
        ).toBeInTheDocument();
        expect(screen.getByText(/Claw Attack/)).toBeInTheDocument();
        // The pseudo-row "Legendary Action Uses: 3" must not double-render as an action.
        expect(screen.queryByText(/Legendary Action Uses/)).not.toBeInTheDocument();
        expect(container.textContent).not.toMatch(/Uses:/);
        // No lair clause when the name carries no variant.
        expect(container.textContent).not.toContain('in Lair');
    });

    it('extends the pool template with the lair variant carried in the name', () => {
        const monster = createMonster([
            createPoolCarrier({
                name: 'Legendary Action Uses: 3 (4 in Lair)',
                description: 'In its lair the monster has 4 uses.',
            }),
            createRealAction(),
        ]);
        render(<MonsterLegendaryActions monster={monster} />);
        const sentence = screen.getByText(/Monster can take 3 legendary actions/).textContent;
        expect(sentence).toContain('(4 in Lair)');
        expect(sentence).toContain('3 legendary actions');
        expect(sentence).toContain('only one at a time');
    });

    it('finds the pool carrier even when it is not the first item', () => {
        const monster = createMonster([
            createRealAction({ name: 'Multiattack' }),
            createPoolCarrier(),
        ]);
        render(<MonsterLegendaryActions monster={monster} />);
        expect(screen.getByText(/Monster can take 3 legendary actions/)).toBeInTheDocument();
        expect(screen.getByText(/Multiattack/)).toBeInTheDocument();
    });

    // LICH regression guard: the lich is the only monster whose first name+uses items are NOT pool
    // carriers — Deathly Teleport and Disrupt Life carry mechanical keys, so no template may render.
    it('renders no pool template when uses-carrying items have mechanical keys (lich shape)', () => {
        const monster = createMonster([
            {
                name: 'Deathly Teleport',
                uses: 1,
                recharge: false,
                damage_dice_primary: '2d10',
                damage_type_primary: 'Necrotic',
                renderDescription: vi.fn(() => ({ __html: 'The lich teleports.' })),
            },
            {
                name: 'Disrupt Life',
                uses: 1,
                recharge: false,
                save_dc: 20,
                save_type: 'Constitution',
                save_effect: 'Failure: 31 (9d6) Necrotic damage.',
                renderDescription: vi.fn(() => ({ __html: 'Constitution Saving Throw.' })),
            },
            {
                name: 'Frightening Gaze',
                save_dc: 20,
                save_type: 'Wisdom',
                renderDescription: vi.fn(() => ({ __html: 'The lich casts Fear.' })),
            },
        ]);
        const { container } = render(<MonsterLegendaryActions monster={monster} />);
        expect(container.textContent).not.toContain('Monster can take');
        expect(screen.getByText(/Deathly Teleport/)).toBeInTheDocument();
        expect(screen.getByText(/Disrupt Life/)).toBeInTheDocument();
        expect(screen.getByText(/Frightening Gaze/)).toBeInTheDocument();
    });

    it('renders the name without crashing when renderDescription is missing', () => {
        render(
            <MonsterLegendaryActions
                monster={createMonster([createRealAction({ renderDescription: null })])}
            />
        );
        expect(screen.getByText(/Lash/)).toBeInTheDocument();
    });

    it('does not treat a 0-uses item as a pool carrier', () => {
        render(
            <MonsterLegendaryActions monster={createMonster([createPoolCarrier({ uses: 0 })])} />
        );
        expect(screen.queryByText(/Monster can take/)).not.toBeInTheDocument();
        expect(screen.getByText(/Legendary Action Uses: 3/)).toBeInTheDocument();
    });

    // Regression pin (tidy-up 18/22): the adapters pass non-objects through untouched
    // (normalizeAction returns strings as-is), so a legacy prose STRING entry can arrive.
    // Before the fix `{legendaryAction.name}` was undefined for a string, collapsing the row
    // to a bare ':' line. Same shape handling as MonsterActions: render the string as the name.
    it('renders a legacy prose string entry as its text, not a bare-colon line', () => {
        render(
            <MonsterLegendaryActions
                monster={createMonster(['The shadow makes one longsword attack and ends its turn hidden.'])}
            />
        );
        expect(screen.getByText(/The shadow makes one longsword attack/)).toBeInTheDocument();
        // No row may consist of a name-less bare ':' (what the undefined .name used to render).
        expect(screen.queryByText(/^:$/)).not.toBeInTheDocument();
    });
});