// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// ?index= URL-SYNC contract for in-place expansion (2026-12-11 QA backlog):
// expandMonsterCard used to only set shownMonster state, so an in-place
// expansion left the URL naming a STALE target and a reload re-expanded it.
// Contract under test here: expand writes setSearchParams({ index })
// (MonsterSearch.expandCard parity), monster collapse REWRITES to the
// deepest-live-target (the still-expanded parent subtype) instead of clearing,
// subtype expand writes { index } / collapse clears it, and the group-header
// accordion contract is unchanged.
// COLD deep-link expansion itself is owned by MonsterLore.test.jsx
// (deep-link (?index=) expansion block) — the reload simulations that used to
// live here re-rendered at a written URL through that same effect, so they
// were duplicates. This file uses the REAL SubtypeCard so monsters INSIDE a
// subtype render and are clickable (MonsterLore.test.jsx mocks it).

// Mutable state for mocking hooks (same pattern as MonsterLore.test.jsx)
const useMonstersState = { data: [], loading: false };
const useMonsterTypesState = { data: [], loading: false };
const useMonsterSubtypesState = { data: [], loading: false };

vi.mock('../../data/dataService', () => ({
    useMonsters: vi.fn(() => useMonstersState),
    useMonsterTypes: vi.fn(() => useMonsterTypesState),
    useMonsterSubtypes: vi.fn(() => useMonsterSubtypesState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// Same expand-button convention as MonsterLore.test.jsx
vi.mock('../2024/monsters/Monster2024', () => ({
    default: vi.fn(({ monster, expand, onExpand }) => (
        <div data-testid={`monster2024-${monster?.index}`}>
            <span>{monster?.name}</span>
            <button data-testid={`expand-monster2024-${monster?.index}`}
                    onClick={() => onExpand(!expand)}
                    aria-expanded={expand}>
                {expand ? 'Collapse' : 'Expand'}
            </button>
        </div>
    )),
}));

import MonsterLore from './MonsterLore';

// URL probe: renders the live ?index= param so tests can assert URL rewrites
// under MemoryRouter (the router's location is the only URL authority there).
function UrlIndexProbe() {
    const [searchParams] = useSearchParams();
    return <div data-testid="url-index">{searchParams.get('index') ?? ''}</div>;
}

describe('MonsterLore — expansion ?index= URL sync', () => {
    // Acceptance-scenario dataset: subtype black-dragons under the Dragon
    // group owns ancient-black-dragon + adult-black-dragon; a second (Beast)
    // group exists for the group-header accordion contract. shadow-drake
    // belongs to the Dragon type but NO subtype, so it renders in the group's
    // "Monsters without Subtype" section — the monster-collapse case with no
    // parent subtype to rewrite the URL to.
    const loreMonsters = [
        { index: 'ancient-black-dragon', name: 'Ancient Black Dragon' },
        { index: 'adult-black-dragon', name: 'Adult Black Dragon' },
        { index: 'shadow-drake', name: 'Shadow Drake' },
    ];
    const loreTypes = [
        // The type's monsters array is the AUTHORITATIVE parent mapping
        // (resolveParentType) — without it the subtype orphans into an
        // undefined-named group.
        { index: 'dragon', name: 'Dragon', description: '', monsters: ['ancient-black-dragon', 'adult-black-dragon', 'shadow-drake'], book: 'MM', page: 1 },
        { index: 'beast', name: 'Beast', description: '', monsters: [], book: 'MM', page: 2 },
    ];
    const loreSubtypes = [
        { index: 'black-dragons', name: 'Black Dragons', type: 'dragon', description: '', monsters: ['ancient-black-dragon', 'adult-black-dragon'] },
    ];

    beforeEach(() => {
        useMonstersState.data = loreMonsters;
        useMonstersState.loading = false;
        useMonsterTypesState.data = loreTypes;
        useMonsterTypesState.loading = false;
        useMonsterSubtypesState.data = loreSubtypes;
        useMonsterSubtypesState.loading = false;
        vi.clearAllMocks();
    });

    const renderWithIndex = (index) =>
        render(
            <RuleVersionProvider>
                <MemoryRouter initialEntries={[`/?index=${index}`]}>
                    <MonsterLore />
                    <UrlIndexProbe />
                </MemoryRouter>
            </RuleVersionProvider>
        );

    const renderBare = () =>
        render(
            <RuleVersionProvider>
                <MemoryRouter initialEntries={['/']}>
                    <MonsterLore />
                    <UrlIndexProbe />
                </MemoryRouter>
            </RuleVersionProvider>
        );

    it('in-place monster expansion rewrites ?index= to the new monster and collapses the previous one (MonsterSearch.expandCard parity)', () => {
        renderWithIndex('ancient-black-dragon');
        // The cold deep link itself never rewrites the URL — the deep-link
        // effect must leave ?index= naming the target it expanded.
        expect(screen.getByTestId('url-index').textContent).toBe('ancient-black-dragon');

        fireEvent.click(screen.getByTestId('expand-monster2024-adult-black-dragon'));
        expect(screen.getByTestId('url-index')).toHaveTextContent('adult-black-dragon');
        // single shownMonster: the previous one collapses, the new one expands
        expect(screen.getByTestId('expand-monster2024-ancient-black-dragon')).toHaveAttribute('aria-expanded', 'false');
        expect(screen.getByTestId('expand-monster2024-adult-black-dragon')).toHaveAttribute('aria-expanded', 'true');
    });

    it('collapsing the in-place-expanded monster REWRITES ?index= to the still-expanded parent subtype, not clear (deepest-live-target)', () => {
        renderWithIndex('ancient-black-dragon');
        fireEvent.click(screen.getByTestId('expand-monster2024-adult-black-dragon'));
        expect(screen.getByTestId('url-index')).toHaveTextContent('adult-black-dragon');

        fireEvent.click(screen.getByTestId('expand-monster2024-adult-black-dragon'));
        // bug-monster-lore-subtype-url-sync: the old collapse wrote setSearchParams({})
        // and wiped the URL while the parent subtype stayed expanded — a reload
        // then lost the live subtree. The collapse now rewrites to the deepest
        // live target (the monster's parent subtype). Exact-text assertion:
        // toHaveTextContent('') would be vacuously true.
        expect(screen.getByTestId('url-index').textContent).toBe('black-dragons');
        expect(screen.getByTestId('expand-monster2024-adult-black-dragon')).toHaveAttribute('aria-expanded', 'false');
        // the group/subtype accordion state survives the monster collapse
        expect(document.querySelector('.outer.card.active')?.id).toBe('Dragon');
        expect(document.querySelector('#black-dragons .card.active')).toBeInTheDocument();
    });

    it('group-header accordion URL contract is unchanged: switch rewrites to the new display name, toggle-off clears, one active at a time', () => {
        const { container } = renderBare();
        expect(screen.getByTestId('url-index').textContent).toBe('');

        // Scope to .card-title: the URL probe re-renders the live ?index= text
        // ('Dragon'/'Beast'), which would otherwise collide with getByText.
        const header = (name) => screen.getByText(name, { selector: '.card-title' }).closest('.clickable');

        fireEvent.click(header('Dragon'));
        expect(screen.getByTestId('url-index')).toHaveTextContent('Dragon');
        expect(container.querySelectorAll('.outer.card.active')).toHaveLength(1);
        expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');

        fireEvent.click(header('Beast'));
        expect(screen.getByTestId('url-index')).toHaveTextContent('Beast');
        expect(container.querySelectorAll('.outer.card.active')).toHaveLength(1);
        expect(container.querySelector('.outer.card.active')?.id).toBe('Beast');

        fireEvent.click(header('Beast'));
        expect(screen.getByTestId('url-index').textContent).toBe('');
        expect(container.querySelector('.outer.card.active')).not.toBeInTheDocument();
    });

    describe('subtype-level ?index= URL sync', () => {
        // The whole subtype .card div owns the toggle (SubtypeCard.jsx onClick
        // + stopPropagation) — same click convention as the monster tests above.
        const clickSubtype = () => fireEvent.click(screen.getByText('Black Dragons').closest('.card'));

        it('expanding a subtype in place writes ?index=<subtype-index>', () => {
            const { container } = renderWithIndex('dragon');
            expect(screen.getByTestId('url-index').textContent).toBe('dragon');

            clickSubtype();
            expect(screen.getByTestId('url-index').textContent).toBe('black-dragons');
            expect(container.querySelector('#black-dragons .card.active')).toBeInTheDocument();
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
        });

        it('collapsing a subtype clears ?index= — including the cold deep-linked one (no stale re-expansion on reload)', () => {
            // bug-monster-lore-subtype-url-sync: subtype expand used to write
            // nothing and collapse left a stale ?index= that re-expanded the
            // collapsed subtree. Start AT the stale URL (cold deep link) so the
            // collapse must clear it — the strongest entry state for the lock.
            const { container } = renderWithIndex('black-dragons');
            expect(container.querySelector('#black-dragons .card.active')).toBeInTheDocument();
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');

            clickSubtype();
            // Exact-text: toHaveTextContent('') would be vacuously true.
            expect(screen.getByTestId('url-index').textContent).toBe('');
            expect(container.querySelector('#black-dragons .card.active')).not.toBeInTheDocument();
            // the group itself stays expanded — only the subtype target clears
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
        });

        it('collapsing a subtype drops a monster expanded inside it — re-expanding shows it collapsed', () => {
            const { container } = renderWithIndex('adult-black-dragon');
            expect(screen.getByTestId('expand-monster2024-adult-black-dragon')).toHaveAttribute('aria-expanded', 'true');

            clickSubtype();
            expect(screen.getByTestId('url-index').textContent).toBe('');
            expect(screen.queryByTestId('expand-monster2024-adult-black-dragon')).not.toBeInTheDocument();

            // Secondary-observation lock: the subtype collapse resets shownMonster
            // too, so re-expanding the subtype never resurrects the old monster.
            clickSubtype();
            expect(screen.getByTestId('expand-monster2024-adult-black-dragon')).toHaveAttribute('aria-expanded', 'false');
            expect(container.querySelector('#black-dragons .card.active')).toBeInTheDocument();
        });

        it('collapsing a monster WITHOUT a subtype still clears ?index= (no parent to rewrite to)', () => {
            const { container } = renderWithIndex('dragon');
            // shadow-drake renders in the group's "Monsters without Subtype"
            // section — its collapse has no parent-subtype target to rewrite to.
            fireEvent.click(screen.getByTestId('expand-monster2024-shadow-drake'));
            expect(screen.getByTestId('url-index').textContent).toBe('shadow-drake');

            fireEvent.click(screen.getByTestId('expand-monster2024-shadow-drake'));
            expect(screen.getByTestId('url-index').textContent).toBe('');
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
        });
    });
});