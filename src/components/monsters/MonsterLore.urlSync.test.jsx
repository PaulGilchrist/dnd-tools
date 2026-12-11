import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// ?index= URL-sync contract for in-place monster AND subtype expansion
// (2026-12-11 QA backlog item): expandMonsterCard only set shownMonster state,
// so after a cold deep link an in-place expansion left the URL naming the
// STALE target and a reload re-expanded it. The fix mirrors the sibling
// MonsterSearch.expandCard contract — expand writes setSearchParams({ index }),
// matching the lane's group-header path (push semantics). The subtype level
// joined the contract in .opencode/plans/resolved/bug-monster-lore-subtype-url-sync:
// subtype expand writes { index }, subtype collapse clears it, and monster
// collapse REWRITES to the still-expanded parent subtype (deepest-live-target)
// instead of clearing while the subtree is live. These tests lock the contract.
// Multiple test files per component follow the repo's established pattern
// (MonsterLore.dataError.test.jsx / MonsterLore.noFlash.test.jsx). This file
// uses the REAL SubtypeCard so monsters INSIDE a subtype — the acceptance
// scenario's shape — render and are clickable (MonsterLore.test.jsx mocks it).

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

describe('MonsterLore — in-place monster expansion ?index= URL sync', () => {
    // Mirrors the acceptance scenario: subtype black-dragons under the Dragon
    // group owns ancient-black-dragon + adult-black-dragon; a second (Beast)
    // group exists for the group-header accordion contract lock. shadow-drake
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

    it('cold monster deep link still expands group + parent subtype + monster and keeps the URL (regression lock)', () => {
        const { container } = renderWithIndex('ancient-black-dragon');
        expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
        expect(container.querySelector('#black-dragons .card.active')).toBeInTheDocument();
        expect(screen.getByTestId('expand-monster2024-ancient-black-dragon')).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByTestId('url-index')).toHaveTextContent('ancient-black-dragon');
    });

    it('in-place expansion of a DIFFERENT monster rewrites ?index= to the new monster (MonsterSearch.expandCard parity)', () => {
        renderWithIndex('ancient-black-dragon');
        fireEvent.click(screen.getByTestId('expand-monster2024-adult-black-dragon'));
        expect(screen.getByTestId('url-index')).toHaveTextContent('adult-black-dragon');
        // single shownMonster: the previous one collapses, the new one expands
        expect(screen.getByTestId('expand-monster2024-ancient-black-dragon')).toHaveAttribute('aria-expanded', 'false');
        expect(screen.getByTestId('expand-monster2024-adult-black-dragon')).toHaveAttribute('aria-expanded', 'true');
    });

    it('a reload of the rewritten URL re-expands the NEWLY expanded monster, not the stale deep-link target', () => {
        const { container } = renderWithIndex('adult-black-dragon');
        expect(screen.getByTestId('expand-monster2024-adult-black-dragon')).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByTestId('expand-monster2024-ancient-black-dragon')).toHaveAttribute('aria-expanded', 'false');
        expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
        expect(container.querySelector('#black-dragons .card.active')).toBeInTheDocument();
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

    it('a bare (post-collapse) reload re-expands nothing', () => {
        const { container } = renderBare();
        expect(container.querySelector('.outer.card.active')).not.toBeInTheDocument();
        // collapsed lane: no subtype body, hence no monster cards at all
        expect(screen.queryByText('Black Dragons')).not.toBeInTheDocument();
        expect(screen.queryByTestId('expand-monster2024-ancient-black-dragon')).not.toBeInTheDocument();
        expect(screen.queryByTestId('expand-monster2024-adult-black-dragon')).not.toBeInTheDocument();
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

    it('in-place expansion from a GROUP-name URL rewrites ?index= to the monster index', () => {
        renderWithIndex('Dragon');
        // reveal the subtype card first — its monsters only render when expanded
        fireEvent.click(screen.getByText('Black Dragons').closest('.card'));
        expect(screen.getByTestId('expand-monster2024-adult-black-dragon')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('expand-monster2024-adult-black-dragon'));
        expect(screen.getByTestId('url-index')).toHaveTextContent('adult-black-dragon');
        expect(screen.getByTestId('expand-monster2024-adult-black-dragon')).toHaveAttribute('aria-expanded', 'true');
    });

    // bug-monster-lore-subtype-url-sync: the subtype level never URL-synced —
    // expand wrote nothing (reload lost it), collapse left a stale target that
    // re-expanded the collapsed subtree on reload. The subtype handlers now
    // carry the same deepest-live-target contract as the group/monster levels.
    describe('subtype-level ?index= URL sync', () => {
        // The whole subtype .card div owns the toggle (SubtypeCard.jsx onClick
        // + stopPropagation) — same click convention as the test above.
        const clickSubtype = () => fireEvent.click(screen.getByText('Black Dragons').closest('.card'));

        it('expanding a subtype in place writes ?index=<subtype-index>', () => {
            const { container } = renderWithIndex('dragon');
            expect(screen.getByTestId('url-index').textContent).toBe('dragon');

            clickSubtype();
            expect(screen.getByTestId('url-index').textContent).toBe('black-dragons');
            expect(container.querySelector('#black-dragons .card.active')).toBeInTheDocument();
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
        });

        it('a reload at the subtype URL the expansion wrote re-expands the subtype (no lost expansion)', () => {
            // Reload simulation: fresh render AT the URL expandCard wrote above.
            const { container } = renderWithIndex('black-dragons');
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
            expect(container.querySelector('#black-dragons .card.active')).toBeInTheDocument();
        });

        it('collapsing a subtype clears ?index= so a reload cannot resurrect it', () => {
            const { container } = renderWithIndex('dragon');
            clickSubtype();
            expect(screen.getByTestId('url-index').textContent).toBe('black-dragons');

            clickSubtype();
            expect(screen.getByTestId('url-index').textContent).toBe('');
            expect(container.querySelector('#black-dragons .card.active')).not.toBeInTheDocument();
            // the group itself stays expanded — only the subtype target clears
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
        });

        it('collapsing the cold deep-linked subtype clears its target (no stale re-expansion on reload)', () => {
            const { container } = renderWithIndex('black-dragons');
            expect(container.querySelector('#black-dragons .card.active')).toBeInTheDocument();

            clickSubtype();
            // The stale-target lock: before the fix the collapse wrote nothing
            // and ?index=black-dragons re-expanded the collapsed subtree.
            expect(screen.getByTestId('url-index').textContent).toBe('');
            expect(container.querySelector('#black-dragons .card.active')).not.toBeInTheDocument();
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