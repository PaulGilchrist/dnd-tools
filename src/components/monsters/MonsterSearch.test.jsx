// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

const useMonstersState = { data: [], loading: false };

const searchParamsState = {
    params: new URLSearchParams(),
    setParamsFn: vi.fn((newParams) => {
        if (typeof newParams === 'function') {
            searchParamsState.params = new URLSearchParams(newParams(searchParamsState.params));
        } else if (typeof newParams === 'object') {
            searchParamsState.params = new URLSearchParams(newParams);
        } else {
            searchParamsState.params = new URLSearchParams(newParams);
        }
    }),
};

vi.mock('react-router-dom', async () => {
    const real = await vi.importActual('react-router-dom');
    return {
        ...real,
        useLocation: vi.fn(() => ({ pathname: '/monsters' })),
        useSearchParams: vi.fn(() => [
            searchParamsState.params,
            searchParamsState.setParamsFn,
         ]),
        };
});

vi.mock('../../data/dataServiceHooks', () => ({
    useMonsters: vi.fn(() => useMonstersState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../hooks/useMonsterFilter', async () => {
    const actual = await vi.importActual('../../hooks/useMonsterFilter');
    return {
        ...actual,
        useMonsterFilter: vi.fn(() => ({
            filter: { name: '', type: 'All', size: 'All' },
            // setFilter rides along with the real hook's return shape — the
            // useUrlFilterReapply effect calls it when the seeded URL carries
            // filter params (the expandCard merge tests seed exactly that).
            setFilter: vi.fn(),
            updateFilter: vi.fn(),
            showMonster: vi.fn(() => true),
           })),
    };
});

vi.mock('../../hooks/useMonsterBookmarks', () => ({
    useMonsterBookmarks: vi.fn(() => ({
        updateMonstersWithBookmarks: vi.fn((monsters) => monsters || []),
        handleBookmarkChange: vi.fn(),
        })),
    }));

vi.mock('../2024/monsters/Monster2024FilterForm', () => ({
    default: vi.fn(({ children }) => <div data-testid="filter-form">{children}</div>),
}));

vi.mock('../2024/monsters/Monster2024FilterControls', () => ({
    default: vi.fn(() => (
        <div data-testid="filter-controls">Filter Controls</div>
     )),
}));

vi.mock('../2024/monsters/Monster2024List', () => ({
    default: vi.fn(({ monsters, shownCard }) => (
        <div data-testid="monster-list">
          MonsterList with {monsters.length} monsters, shownCard: {shownCard || 'none'}
        </div>
     )),
}));

vi.mock('./Loading', () => ({
    default: vi.fn(() => <div data-testid="loading">Loading...</div>),
}));

import MonsterSearch from './MonsterSearch';
import Monster2024List from '../2024/monsters/Monster2024List';
import { scrollIntoView } from '../../data/utils';

describe('MonsterSearch', () => {
    const mockMonsters = [
        { index: 'goblin', name: 'Goblin' },
        { index: 'orc', name: 'Orc' },
    ];

    beforeEach(() => {
        useMonstersState.data = [];
        useMonstersState.loading = false;
        searchParamsState.params = new URLSearchParams();
        searchParamsState.setParamsFn.mockReset();
        scrollIntoView.mockClear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    const renderWithRouter = (component, initialEntries = ['/monsters']) =>
        render(
            <RuleVersionProvider>
                <MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>
            </RuleVersionProvider>
        );

    it('shows Loading alone while the monster list loads — no filter form, no list', () => {
        useMonstersState.loading = true;
        useMonstersState.data = null;
        renderWithRouter(<MonsterSearch />);
        expect(screen.getByTestId('loading')).toBeInTheDocument();
        expect(screen.queryByTestId('filter-form')).not.toBeInTheDocument();
        expect(screen.queryByTestId('monster-list')).not.toBeInTheDocument();
    });

    it('renders the filter controls and the monster list with the loaded data', () => {
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        renderWithRouter(<MonsterSearch />);
        expect(screen.getByTestId('filter-form')).toBeInTheDocument();
        expect(screen.getByTestId('filter-controls')).toBeInTheDocument();
        expect(screen.getByTestId('monster-list')).toHaveTextContent('MonsterList with 2 monsters');
    });

    it('renders an empty monster list when no monsters have loaded yet', () => {
        // data = null also covers the `monstersData || []` guard.
        useMonstersState.data = null;
        useMonstersState.loading = false;
        renderWithRouter(<MonsterSearch />);
        expect(screen.getByTestId('monster-list')).toHaveTextContent('MonsterList with 0 monsters, shownCard: none');
    });

    it('sets shownCard and scrolls into view when the URL index matches a monster', async () => {
        searchParamsState.params = new URLSearchParams({ index: 'goblin' });
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        renderWithRouter(<MonsterSearch />);
        expect(screen.getByTestId('monster-list')).toHaveTextContent('shownCard: goblin');
        await waitFor(() => {
            expect(scrollIntoView).toHaveBeenCalledWith('goblin');
        });
    });

    it('does not set shownCard when the URL index matches no monster', () => {
        searchParamsState.params = new URLSearchParams({ index: 'nonexistent' });
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        renderWithRouter(<MonsterSearch />);
        expect(screen.getByTestId('monster-list')).toHaveTextContent('shownCard: none');
    });

    it('scrolls to the URL index once a cold deep-link list finishes loading', async () => {
        // Regression: cold deep link (?index=) rendered <Loading /> on mount,
        // so the target element did not exist and the scroll never happened.
        searchParamsState.params = new URLSearchParams({ index: 'goblin' });
        useMonstersState.data = null;
        useMonstersState.loading = true;
        const { rerender } = renderWithRouter(<MonsterSearch />);
        expect(scrollIntoView).not.toHaveBeenCalled();
        // data arrives — the list renders only after loading ends
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        rerender(
            <RuleVersionProvider>
                <MemoryRouter><MonsterSearch /></MemoryRouter>
            </RuleVersionProvider>
        );
        await waitFor(() => {
            expect(scrollIntoView).toHaveBeenCalledWith('goblin');
        });
    });

    // 2026-12-12 run-60 backlog: expand/collapse write through the shared
    // cardIndexParams UPDATER — expand MERGES ?index= into the existing
    // params, collapse strips ONLY it. The old setSearchParams({ index }) /
    // setSearchParams({}) writes REPLACED the whole query string, dropping
    // an active share-link filter from the address bar (state + the lane key
    // kept it — a URL-representation divergence). The mock setParamsFn
    // applies the functional form to searchParamsState.params, so the
    // assertions below read the resulting param set.
    it('merges ?index= into the existing filter params when expanding a card', () => {
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        searchParamsState.params = new URLSearchParams({ name: 'goblin', size: 'Small' });
        renderWithRouter(<MonsterSearch />);
        const expandCard = Monster2024List.mock.calls[0][0].expandCard;
        expandCard('goblin', true);
        const [updater] = searchParamsState.setParamsFn.mock.calls[0];
        expect(typeof updater).toBe('function');
        expect(searchParamsState.params.toString()).toBe('name=goblin&size=Small&index=goblin');
    });

    it.each([
        ['collapsing strips ONLY ?index= — the filter params remain',
            { name: 'goblin', size: 'Small', index: 'goblin' }, 'name=goblin&size=Small'],
        ['collapsing an index-only URL lands on a clean param set',
            { index: 'goblin' }, ''],
    ])('%s', (_label, seed, expected) => {
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        searchParamsState.params = new URLSearchParams(seed);
        renderWithRouter(<MonsterSearch />);
        const expandCard = Monster2024List.mock.calls[0][0].expandCard;
        expandCard('goblin', false);
        expect(searchParamsState.params.toString()).toBe(expected);
    });

    it('scrolls into view when expanding a card', async () => {
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        const { rerender } = renderWithRouter(<MonsterSearch />);
        const expandCard = Monster2024List.mock.calls[0][0].expandCard;
        expandCard('orc', true);
        rerender(
            <RuleVersionProvider>
                <MemoryRouter><MonsterSearch /></MemoryRouter>
            </RuleVersionProvider>
        );
        await waitFor(() => {
            expect(scrollIntoView).toHaveBeenCalledWith('orc');
        });
    });

    // Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
    // page title): the rules-lane .page-header + h1.card-title pattern
    // (Conditions.jsx), exactly one h1 carrying the lane's nav title, above the
    // filter form AND the monster list.
    it('renders exactly one h1 with the lane title, above the filter form and the list', () => {
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        renderWithRouter(<MonsterSearch />);

        const headings = document.querySelectorAll('h1');
        expect(headings).toHaveLength(1);
        const heading = headings[0];
        expect(heading).toHaveTextContent('Monster Search');
        expect(heading).toHaveClass('card-title');
        const pageHeader = heading.closest('.page-header');
        expect(pageHeader).not.toBeNull();

        // Document-order lock (jsdom has no geometry — WeaponMastery2024.test.jsx
        // pattern): the header precedes the filter form and the monster list.
        const filterForm = screen.getByTestId('filter-form');
        expect(pageHeader.compareDocumentPosition(filterForm)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        const monsterList = screen.getByTestId('monster-list');
        expect(pageHeader.compareDocumentPosition(monsterList)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});
