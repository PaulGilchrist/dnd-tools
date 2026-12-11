import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// ?index= URL-sync contract for in-place monster expansion (2026-12-11 QA
// backlog item): expandMonsterCard only set shownMonster state, so after a
// cold deep link an in-place expansion left the URL naming the STALE target
// and a reload re-expanded it. The fix mirrors the sibling MonsterSearch
// .expandCard contract exactly — expand writes setSearchParams({ index }),
// collapse clears it with setSearchParams({}) — matching the lane's group-
// header path (push semantics). These tests lock the new contract.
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
    // group exists for the group-header accordion contract lock.
    const loreMonsters = [
        { index: 'ancient-black-dragon', name: 'Ancient Black Dragon' },
        { index: 'adult-black-dragon', name: 'Adult Black Dragon' },
    ];
    const loreTypes = [
        // The type's monsters array is the AUTHORITATIVE parent mapping
        // (resolveParentType) — without it the subtype orphans into an
        // undefined-named group.
        { index: 'dragon', name: 'Dragon', description: '', monsters: ['ancient-black-dragon', 'adult-black-dragon'], book: 'MM', page: 1 },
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

    it('collapsing the in-place-expanded monster CLEARS ?index= (MonsterSearch collapse contract)', () => {
        renderWithIndex('ancient-black-dragon');
        fireEvent.click(screen.getByTestId('expand-monster2024-adult-black-dragon'));
        expect(screen.getByTestId('url-index')).toHaveTextContent('adult-black-dragon');

        fireEvent.click(screen.getByTestId('expand-monster2024-adult-black-dragon'));
        // sibling contract: collapse writes setSearchParams({}) — the URL must
        // NOT still name the collapsed monster as if expanded. Exact-text
        // assertion: toHaveTextContent('') would be vacuously true.
        expect(screen.getByTestId('url-index').textContent).toBe('');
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
});