import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Mutable state for mocking hooks
const useMonstersState = { data: [], loading: false };
const useMonsterTypesState = { data: [], loading: false };
const useMonsterSubtypesState = { data: [], loading: false };
const use2024SubtypesState = { data: [], loading: false };

vi.mock('../../data/dataService', () => ({
  getBaseUrl: vi.fn(() => ''),
  useDataCache: vi.fn((key) => {
    if (key === 'monsters') return useMonstersState;
    if (key === 'monsterTypes') return useMonsterTypesState;
    return { data: [], loading: false };
  }),
  useMonsters: vi.fn(() => useMonstersState),
  useMonsterTypes: vi.fn(() => useMonsterTypesState),
  useMonsterSubtypes: vi.fn(() => useMonsterSubtypesState),
  use2024MonsterSubtypes: vi.fn(() => use2024SubtypesState),
}));

vi.mock('../../hooks/useVersionedData', () => ({
  useVersionedData: vi.fn((entity) => {
    if (entity === 'monsters') return useMonstersState;
    if (entity === 'monsterTypes') return useMonsterTypesState;
    return { data: [], loading: false };
  }),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

// No utils/localStorage mock needed: MonsterLore itself no longer touches
// localStorage (the dead monsterLoreFilter seed was removed 2026-12-09). The
// only remaining consumer in the render tree is RuleVersionContext, which
// works against the real module under jsdom (empty storage -> '5e').

vi.mock('../../utils/htmlUtils', () => ({
  renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

vi.mock('./Monster', () => ({
  default: vi.fn(({ monster, expand, onExpand }) => (
          <div data-testid={`monster-${monster?.index}`}>
              <span>{monster?.name}</span>
              <button data-testid={`expand-monster-${monster?.index}`}
                      onClick={() => onExpand(!expand)}
                      aria-expanded={expand}>
                  {expand ? 'Collapse' : 'Expand'}
              </button>
          </div>
      )),
}));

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

vi.mock('../2024/monsters/SubtypeCard', () => ({
  default: vi.fn(() => (
          <div data-testid="subtype-card">
              <div className="card w-100">
                  <div className="card-header clickable">
                      <div className="card-title">Subtype</div>
                  </div>
              </div>
          </div>
      )),
}));

import MonsterLore from './MonsterLore';
import Monster2024 from '../2024/monsters/Monster2024';
import SubtypeCard from '../2024/monsters/SubtypeCard';
import { scrollIntoView } from '../../data/utils';

describe('MonsterLore', () => {
    const mockMonsterTypes = [
         {
            index: 'aberration-entry',
            name: 'Aberration',
            description: '<p>Aberrations are strange creatures.</p>',
            monsters: [],
            book: 'Monster Manual',
            page: 1,
          },
          {
            index: 'beast-entry',
            name: 'Beast',
            description: '<p>Beasts are animals.</p>',
            monsters: [],
            book: 'Monster Manual',
            page: 2,
          },
       ];

    const mockMonsters = [
         { index: 'goblin', name: 'Goblin' },
         { index: 'orc', name: 'Orc' },
       ];

    beforeEach(() => {
        useMonstersState.data = [];
        useMonstersState.loading = false;
        useMonsterTypesState.data = [];
        useMonsterTypesState.loading = false;
        useMonsterSubtypesState.data = [];
        useMonsterSubtypesState.loading = false;
        use2024SubtypesState.data = [];
        use2024SubtypesState.loading = false;
        vi.clearAllMocks();
      });

    const renderWithRouter = (component) =>
        render(
            <RuleVersionProvider>
                <MemoryRouter>{component}</MemoryRouter>
            </RuleVersionProvider>
        );

    describe('loading state', () => {
        it('shows loading message when monstersLoading is true', () => {
            useMonstersState.loading = true;
            useMonstersState.data = null;
            renderWithRouter(<MonsterLore />);
            expect(screen.getByText('Loading monster lore...')).toBeInTheDocument();
          });

        it('shows loading message when subtypeLoading is true', () => {
            useMonstersState.loading = false;
            useMonstersState.data = [];
            useMonsterTypesState.loading = true;
            renderWithRouter(<MonsterLore />);
            expect(screen.getByText('Loading monster lore...')).toBeInTheDocument();
          });
       });

    describe('monster types rendering', () => {
        it('renders a card for each monster type', () => {
            useMonstersState.data = mockMonsters;
            useMonsterTypesState.data = mockMonsterTypes;
            renderWithRouter(<MonsterLore />);
            expect(screen.getByText('Aberration')).toBeInTheDocument();
            expect(screen.getByText('Beast')).toBeInTheDocument();
          });

        it('shows subtype name in card header', () => {
            useMonstersState.data = mockMonsters;
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test Type', description: '', monsters: [], book: 'MM', page: 1 }];
            renderWithRouter(<MonsterLore />);
            expect(screen.getByText('Test Type')).toBeInTheDocument();
          });

        it('uses type name as card id', () => {
            useMonstersState.data = mockMonsters;
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '', monsters: [], book: 'MM', page: 1 }];
            renderWithRouter(<MonsterLore />);
            expect(document.getElementById('Test')).toBeInTheDocument();
          });

        it('does not render body when subtype is collapsed', () => {
            useMonstersState.data = mockMonsters;
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '<p>Test</p>', monsters: [], book: 'MM', page: 1 }];
            renderWithRouter(<MonsterLore />);
            expect(screen.queryByText('Monsters')).not.toBeInTheDocument();
          });
       });

    describe('subtype expansion', () => {
        it('expands subtype on header click', () => {
            useMonstersState.data = [];
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '<p>Test</p>', monsters: [], book: 'MM', page: 1 }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Test').closest('.clickable'));
            expect(screen.getByText('Subtypes')).toBeInTheDocument();
          });

        it('closes subtype on second header click', () => {
            useMonstersState.data = [];
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test Type', description: '<p>Description text.</p>', monsters: [], book: 'MM', page: 1 }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Test Type').closest('.clickable'));
            expect(screen.getByText('Subtypes')).toBeInTheDocument();
            fireEvent.click(screen.getByText('Test Type').closest('.clickable'));
            expect(screen.queryByText('Subtypes')).not.toBeInTheDocument();
           });

        it('adds active class when expanded', () => {
            useMonstersState.data = [];
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '', monsters: [], book: 'MM', page: 1 }];
            const { container } = renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Test').closest('.clickable'));
            expect(container.querySelector('.outer.card.active')).toBeInTheDocument();
          });

        it('does not add active class when collapsed', () => {
            useMonstersState.data = [];
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '', monsters: [], book: 'MM', page: 1 }];
            const { container } = renderWithRouter(<MonsterLore />);
            expect(container.querySelector('.outer.card')).not.toHaveClass('active');
          });
       });

    describe('monster display within subtypes', () => {
        it('renders monsters that match the subtype', () => {
            useMonstersState.data = [{ index: 'goblin', name: 'Goblin' }];
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '', monsters: ['goblin'], book: 'MM', page: 1 }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Test').closest('.clickable'));
            expect(screen.getByTestId('monster2024-goblin')).toBeInTheDocument();
          });

        it('does not render monsters not in the subtype', () => {
            useMonstersState.data = [{ index: 'goblin', name: 'Goblin' }];
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '', monsters: ['orc'], book: 'MM', page: 1 }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Test').closest('.clickable'));
            expect(screen.queryByTestId('monster-goblin')).not.toBeInTheDocument();
          });
       });

    describe('subtype footer', () => {
        it('renders book and page reference', () => {
            useMonstersState.data = [];
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '', monsters: [], book: 'Monster Manual', page: 42 }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Test').closest('.clickable'));
            expect(screen.getByText('Monster Manual (page 42)')).toBeInTheDocument();
          });

        it('renders description via dangerouslySetInnerHTML', () => {
            useMonstersState.data = [];
            useMonsterTypesState.data = [{ index: 'test-entry', name: 'Test', description: '<p>Desc</p>', monsters: [], book: 'MM', page: 1 }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Test').closest('.clickable'));
            expect(screen.getByText('Desc')).toBeInTheDocument();
          });
       });

    describe('edge cases', () => {
        it('handles empty monster types array', () => {
            useMonstersState.data = [];
            useMonsterTypesState.data = [];
            renderWithRouter(<MonsterLore />);
            expect(screen.queryByText('Loading monster lore...')).not.toBeInTheDocument();
           });

        it('handles null monsters data when not loading', () => {
            useMonstersState.data = null;
            useMonsterTypesState.data = [];
            renderWithRouter(<MonsterLore />);
            expect(screen.queryByText('Test')).not.toBeInTheDocument();
           });
       });

    describe('URL index initialization', () => {
        it('auto-expands subtype matching URL index parameter on mount', () => {
            useMonstersState.data = mockMonsters;
            useMonsterTypesState.data = [{ index: 'aberration', name: 'aberration', description: '', monsters: [], book: 'MM', page: 1 }];
            render(
                 <RuleVersionProvider>
                     <MemoryRouter initialEntries={['/?index=aberration']}>
                         <MonsterLore />
                     </MemoryRouter>
                 </RuleVersionProvider>
             );
            expect(screen.getByText('Subtypes')).toBeInTheDocument();
            });
        });

    // Regression: lore deep links never restored the expanded group (case mismatch —
    // the app writes ?index=Dragon but matching compared lowercase data indices, and
    // shownSubtype was stored against the display name). See
    // .opencode/plans/resolved/bug-monster-lore-deep-link-never-expands.md
    describe('lore deep link (?index=) expansion', () => {
        // Mini dataset mirroring the real shape: type 'dragon' owns subtype 'drakes'
        // (resolved via black-drake) plus one monster without a subtype (wyvern).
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
            return render(
                <RuleVersionProvider>
                    <MemoryRouter initialEntries={[`/?index=${index}`]}>
                        <MonsterLore />
                    </MemoryRouter>
                </RuleVersionProvider>
            );
        };

        it('expands the group for the title-case display name the app writes (?index=Dragon)', () => {
            const { container } = renderWithIndex('Dragon');
            const active = container.querySelector('.outer.card.active');
            expect(active).toBeInTheDocument();
            expect(active.id).toBe('Dragon');
            expect(screen.getByText('Subtypes')).toBeInTheDocument();
            expect(scrollIntoView).toHaveBeenCalledWith('Dragon');
        });

        it('expands the group for the lowercase data index (?index=dragon)', () => {
            const { container } = renderWithIndex('dragon');
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
            expect(screen.getByText('Subtypes')).toBeInTheDocument();
            expect(scrollIntoView).toHaveBeenCalledWith('Dragon');
        });

        it('expands the parent group and the subtype card for a subtype index (?index=drakes)', () => {
            const { container } = renderWithIndex('drakes');
            expect(container.querySelector('.outer.card.active')?.id).toBe('Dragon');
            const lastCall = SubtypeCard.mock.calls[SubtypeCard.mock.calls.length - 1];
            expect(lastCall[0].shownCard).toBe('drakes');
            expect(scrollIntoView).toHaveBeenCalledWith('drakes');
        });

        it('expands the group and stat block for a monster without subtype (?index=wyvern)', () => {
            renderWithIndex('wyvern');
            expect(screen.getByTestId('expand-monster2024-wyvern')).toHaveAttribute('aria-expanded', 'true');
            expect(scrollIntoView).toHaveBeenCalledWith('wyvern');
        });

        it('expands the group, parent subtype and stat block for a monster inside a subtype (?index=black-drake)', () => {
            renderWithIndex('black-drake');
            const lastCall = SubtypeCard.mock.calls[SubtypeCard.mock.calls.length - 1];
            expect(lastCall[0].shownCard).toBe('drakes');
            expect(lastCall[0].shownMonster).toBe('black-drake');
            expect(scrollIntoView).toHaveBeenCalledWith('black-drake');
        });

        it('leaves everything collapsed for an unknown index', () => {
            const { container } = renderWithIndex('not-a-lore-entity');
            expect(container.querySelector('.outer.card.active')).not.toBeInTheDocument();
            expect(scrollIntoView).not.toHaveBeenCalled();
        });
        });

    describe('expandCard', () => {
        it('expands an individual monster card when expanded', () => {
            useMonstersState.data = mockMonsters;
            useMonsterTypesState.data = [{
                ...mockMonsterTypes[0],
                monsters: ['goblin', 'orc'],
            }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Aberration').closest('.clickable'));
            expect(screen.getByTestId('expand-monster2024-goblin').textContent).toBe('Expand');
            fireEvent.click(screen.getByTestId('expand-monster2024-goblin'));
            expect(screen.getByTestId('expand-monster2024-goblin').textContent).toBe('Collapse');
            expect(screen.getByTestId('expand-monster2024-goblin')).toHaveAttribute('aria-expanded', 'true');
           });

        it('collapses a monster card when expanded', () => {
            useMonstersState.data = mockMonsters;
            useMonsterTypesState.data = [{
                ...mockMonsterTypes[0],
                monsters: ['goblin', 'orc'],
            }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Aberration').closest('.clickable'));
            fireEvent.click(screen.getByTestId('expand-monster2024-goblin'));
            expect(screen.getByTestId('expand-monster2024-goblin').textContent).toBe('Collapse');
            fireEvent.click(screen.getByTestId('expand-monster2024-goblin'));
            expect(screen.getByTestId('expand-monster2024-goblin').textContent).toBe('Expand');
            expect(screen.getByTestId('expand-monster2024-goblin')).toHaveAttribute('aria-expanded', 'false');
           });
    });

    describe('monster expand prop', () => {
        it('receives expand prop when parent subtype is expanded', () => {
            useMonstersState.data = mockMonsters;
            useMonsterTypesState.data = [{
                  ...mockMonsterTypes[0],
                monsters: ['goblin'],
              }];
            renderWithRouter(<MonsterLore />);
            fireEvent.click(screen.getByText('Aberration').closest('.clickable'));
            expect(Monster2024).toHaveBeenCalled();
            const lastCall = Monster2024.mock.calls[Monster2024.mock.calls.length - 1];
            expect(lastCall[0].expand).toBe(false);
            });
   });
});

// Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
// page title): the rules-lane .page-header + h1.card-title pattern
// (Conditions.jsx), exactly one h1 carrying the lane's nav title, above the
// type-group list.
describe('MonsterLore — page heading (one h1 per page)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Phase 2 of groupSubtypesByType guarantees every monsterTypes entry
        // renders as a type group, so this data yields one group card.
        useMonstersState.data = [{ index: 'goblin', name: 'Goblin', type: 'aberration' }];
        useMonstersState.loading = false;
        useMonsterTypesState.data = [{
            index: 'aberration',
            name: 'Aberration',
            description: '<p>Strange creatures.</p>',
            monsters: ['goblin'],
            book: 'MM',
            page: 1,
        }];
        useMonsterTypesState.loading = false;
        useMonsterSubtypesState.data = [];
        useMonsterSubtypesState.loading = false;
    });

    const renderWithRouter = (component) =>
        render(
            <RuleVersionProvider>
                <MemoryRouter>{component}</MemoryRouter>
            </RuleVersionProvider>
        );

    it('renders exactly one h1 with the lane title, above the type groups', () => {
        renderWithRouter(<MonsterLore />);

        const headings = document.querySelectorAll('h1');
        expect(headings).toHaveLength(1);
        const heading = headings[0];
        expect(heading).toHaveTextContent('Monster Lore');
        expect(heading).toHaveClass('card-title');
        const pageHeader = heading.closest('.page-header');
        expect(pageHeader).not.toBeNull();

        // Document-order lock (jsdom has no geometry — WeaponMastery2024.test.jsx
        // pattern): the header precedes the first type-group card.
        const firstGroup = document.querySelector('.outer.card');
        expect(firstGroup).not.toBeNull();
        expect(pageHeader.compareDocumentPosition(firstGroup)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});
