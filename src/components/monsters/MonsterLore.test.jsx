// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Core behavior contract for MonsterLore: type-group cards, expand/collapse
// toggles, monster rendering, deep-link (?index=) expansion, and the page
// heading. Sibling files own the other contracts:
//   MonsterLore.urlSync.test.jsx   — ?index= URL sync (expand/collapse writes)
//   MonsterLore.dataError.test.jsx — fetch-failure error state + retry
//   MonsterLore.noFlash.test.jsx   — no transient group flash on data load
// The dataError file already locks "loading renders while any fetch is in
// flight"; this file locks the loading message per source flag.

// Mutable state for mocking hooks (same pattern as the sibling files)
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

// Monster2024 mock with an expand-button convention shared across this file's
// tests: aria-expanded reflects the expand prop, the button toggles it.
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

// SubtypeCard mock surfaces the expansion props in the DOM (data-shown-card /
// data-shown-monster) so deep-link assertions stay observable-behavior checks
// instead of SubtypeCard.mock.calls introspection.
vi.mock('../2024/monsters/SubtypeCard', () => ({
    default: vi.fn(({ subtype, shownCard, shownMonster }) => (
        <div data-testid={`subtype-card-${subtype?.index}`}
             data-shown-card={shownCard || ''}
             data-shown-monster={shownMonster || ''}>
            {subtype?.name}
        </div>
    )),
}));

import MonsterLore from './MonsterLore';
import { scrollIntoView } from '../../data/utils';

describe('MonsterLore', () => {
    const renderWithRouter = (component, initialEntries = ['/']) =>
        render(
            <RuleVersionProvider>
                <MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>
            </RuleVersionProvider>
        );

    // The type-group header owns .card-title; scope clicks/asserts to it so
    // body text (descriptions) can never collide with the header lookup.
    const clickGroupHeader = (name) =>
        fireEvent.click(screen.getByText(name, { selector: '.card-title' }).closest('.clickable'));

    beforeEach(() => {
        useMonstersState.data = [];
        useMonstersState.loading = false;
        useMonsterTypesState.data = [];
        useMonsterTypesState.loading = false;
        useMonsterSubtypesState.data = [];
        useMonsterSubtypesState.loading = false;
        vi.clearAllMocks();
    });

    it.each([
        ['monsters', () => { useMonstersState.loading = true; }],
        ['monster types', () => { useMonsterTypesState.loading = true; }],
        ['subtypes', () => { useMonsterSubtypesState.loading = true; }],
    ])('shows the loading message while the %s fetch is in flight', (_label, setLoading) => {
        setLoading();
        renderWithRouter(<MonsterLore />);
        expect(screen.getByText('Loading monster lore...')).toBeInTheDocument();
    });

    it('renders one card per monster type, named and id-ed by the type display name', () => {
        useMonsterTypesState.data = [
            { index: 'aberration-entry', name: 'Aberration', description: '', monsters: [], book: 'MM', page: 1 },
            { index: 'beast-entry', name: 'Beast', description: '', monsters: [], book: 'MM', page: 2 },
        ];
        renderWithRouter(<MonsterLore />);
        // The id is the scroll/deep-link anchor (scrollIntoView(type) targets it).
        expect(screen.getByText('Aberration', { selector: '.card-title' })).toBeInTheDocument();
        expect(screen.getByText('Beast', { selector: '.card-title' })).toBeInTheDocument();
        expect(document.getElementById('Aberration')).toBeInTheDocument();
        expect(document.getElementById('Beast')).toBeInTheDocument();
    });

    it('toggles the group open and closed on header clicks, tracking the active class', () => {
        useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '<p>Test</p>', monsters: [], book: 'MM', page: 1 }];
        const { container } = renderWithRouter(<MonsterLore />);

        // Collapsed by default: no body, no active class.
        expect(screen.queryByText('Subtypes')).not.toBeInTheDocument();
        expect(container.querySelector('.outer.card')).not.toHaveClass('active');

        clickGroupHeader('Test');
        expect(screen.getByText('Subtypes')).toBeInTheDocument();
        expect(container.querySelector('.outer.card.active')).toHaveAttribute('id', 'Test');

        clickGroupHeader('Test');
        expect(screen.queryByText('Subtypes')).not.toBeInTheDocument();
        expect(container.querySelector('.outer.card')).not.toHaveClass('active');
    });

    it('renders only the monsters the type owns when the group is expanded', () => {
        useMonstersState.data = [{ index: 'goblin', name: 'Goblin' }, { index: 'orc', name: 'Orc' }];
        useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '', monsters: ['goblin'], book: 'MM', page: 1 }];
        renderWithRouter(<MonsterLore />);
        clickGroupHeader('Test');
        expect(screen.getByTestId('monster2024-goblin')).toBeInTheDocument();
        expect(screen.queryByTestId('monster2024-orc')).not.toBeInTheDocument();
    });

    // Citation policy (run1#44): merged 5e/2024 dataset — the footer cites the
    // BOOK NAME ONLY, never "(page N)" (a page cannot be accurate for both versions).
    // The fixture keeps page: 42 to pin that the page is ignored, not merely absent.
    it('shows the description HTML and the book-only footer in the expanded body', () => {
        useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '<p>Desc</p>', monsters: [], book: 'Monster Manual', page: 42 }];
        renderWithRouter(<MonsterLore />);
        clickGroupHeader('Test');
        expect(screen.getByText('Desc')).toBeInTheDocument();
        expect(screen.getByText('Monster Manual')).toBeInTheDocument();
        expect(screen.queryByText(/\(page/)).not.toBeInTheDocument();
    });

    it('renders no group cards and no loading message when data is empty or null', () => {
        useMonstersState.data = null; // not-loaded data must not crash the grouped render
        useMonsterTypesState.data = [];
        const { container } = renderWithRouter(<MonsterLore />);
        expect(screen.queryByText('Loading monster lore...')).not.toBeInTheDocument();
        expect(container.querySelector('.outer.card')).not.toBeInTheDocument();
    });

    // Deep-link regression (.opencode/plans/resolved/bug-monster-lore-deep-link-
    // never-expands.md): the app writes ?index=Dragon but data indices are
    // lowercase — both spellings must expand the group and scroll to it.
    describe('deep-link (?index=) expansion', () => {
        // Mini dataset mirroring the real shape: type 'dragon' owns subtype
        // 'drakes' (via black-drake) plus one monster without a subtype (wyvern).
        const deepLinkMonsters = [
            { index: 'black-drake', name: 'Black Drake' },
            { index: 'drake-whelp', name: 'Drake Whelp' },
            { index: 'wyvern', name: 'Wyvern' },
        ];
        const deepLinkTypes = [
            { index: 'dragon', name: 'Dragon', description: '', monsters: ['black-drake', 'wyvern'], book: 'MM', page: 1 },
        ];
        const deepLinkSubtypes = [
            { index: 'drakes', name: 'Drakes', type: 'dragon', description: 'Drakes live in caves.', monsters: ['drake-whelp', 'black-drake'] },
        ];

        const renderWithIndex = (index) => {
            useMonstersState.data = deepLinkMonsters;
            useMonsterTypesState.data = deepLinkTypes;
            useMonsterSubtypesState.data = deepLinkSubtypes;
            return renderWithRouter(<MonsterLore />, [`/?index=${index}`]);
        };

        it.each(['Dragon', 'dragon'])('expands the group for the %s spelling of the type', (index) => {
            const { container } = renderWithIndex(index);
            expect(container.querySelector('.outer.card.active')).toHaveAttribute('id', 'Dragon');
            expect(screen.getByText('Subtypes')).toBeInTheDocument();
            expect(scrollIntoView).toHaveBeenCalledWith('Dragon');
        });

        it('expands the parent group and the subtype card for a subtype index (?index=drakes)', () => {
            const { container } = renderWithIndex('drakes');
            expect(container.querySelector('.outer.card.active')).toHaveAttribute('id', 'Dragon');
            expect(screen.getByTestId('subtype-card-drakes')).toHaveAttribute('data-shown-card', 'drakes');
            expect(scrollIntoView).toHaveBeenCalledWith('drakes');
        });

        it('expands the group and stat block for a monster without subtype (?index=wyvern)', () => {
            renderWithIndex('wyvern');
            expect(screen.getByTestId('expand-monster2024-wyvern')).toHaveAttribute('aria-expanded', 'true');
            expect(scrollIntoView).toHaveBeenCalledWith('wyvern');
        });

        it('expands the group, parent subtype and stat block for a monster inside a subtype (?index=black-drake)', () => {
            renderWithIndex('black-drake');
            const card = screen.getByTestId('subtype-card-drakes');
            expect(card).toHaveAttribute('data-shown-card', 'drakes');
            expect(card).toHaveAttribute('data-shown-monster', 'black-drake');
            expect(scrollIntoView).toHaveBeenCalledWith('black-drake');
        });

        it('leaves everything collapsed for an unknown index', () => {
            const { container } = renderWithIndex('not-a-lore-entity');
            expect(container.querySelector('.outer.card.active')).not.toBeInTheDocument();
            expect(scrollIntoView).not.toHaveBeenCalled();
        });
    });

    it('toggles an individual monster card open and closed', () => {
        useMonstersState.data = [{ index: 'goblin', name: 'Goblin' }];
        useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '', monsters: ['goblin'], book: 'MM', page: 1 }];
        renderWithRouter(<MonsterLore />);
        clickGroupHeader('Test');
        const expandButton = screen.getByTestId('expand-monster2024-goblin');

        fireEvent.click(expandButton);
        expect(screen.getByTestId('expand-monster2024-goblin')).toHaveAttribute('aria-expanded', 'true');

        fireEvent.click(screen.getByTestId('expand-monster2024-goblin'));
        expect(screen.getByTestId('expand-monster2024-goblin')).toHaveAttribute('aria-expanded', 'false');
    });

    // Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
    // page title): exactly one h1 carrying the lane's nav title, above the
    // type-group list (print.css hides the navbar; this is the print/PDF title).
    it('renders exactly one h1 with the lane title, above the type groups', () => {
        useMonstersState.data = [{ index: 'goblin', name: 'Goblin', type: 'aberration' }];
        useMonsterTypesState.data = [{ index: 'aberration', name: 'Aberration', description: '<p>Strange creatures.</p>', monsters: ['goblin'], book: 'MM', page: 1 }];
        renderWithRouter(<MonsterLore />);

        const headings = document.querySelectorAll('h1');
        expect(headings).toHaveLength(1);
        const heading = headings[0];
        expect(heading).toHaveTextContent('Monster Lore');
        expect(heading).toHaveClass('card-title');
        const pageHeader = heading.closest('.page-header');
        expect(pageHeader).not.toBeNull();

        // Document-order lock (jsdom has no geometry): the header precedes the
        // first type-group card.
        const firstGroup = document.querySelector('.outer.card');
        expect(firstGroup).not.toBeNull();
        expect(pageHeader.compareDocumentPosition(firstGroup)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});