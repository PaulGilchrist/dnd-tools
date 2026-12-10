import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { act } from 'react';
import Races from './Races';

const useVersionedDataState = { data: [], loading: false };
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../hooks/useVersionedData', () => ({
  useVersionedData: vi.fn(() => useVersionedDataState),
}));

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/localStorage', () => ({
  LOCAL_STORAGE_KEYS: { RACES_FILTER: 'races-filter' },
  getVersionedStorageKey: vi.fn((key) => key),
  getLocalStorageItem: vi.fn(() => null),
  setLocalStorageItem: vi.fn(),
}));

vi.mock('./RaceItem', () => ({
  default: vi.fn(({ race, expand, onExpand }) => (
    // id + active class mirror the real RaceItem card contract: the card
    // element carries id={race.index} and toggles .active with expand — the
    // 5e list wrapper must not duplicate the id (id-uniqueness regression
    // lock, docs/test-setup-playbook.md).
    <div id={race?.index} className={expand ? 'card active' : 'card'} data-testid={`race-${race?.index}`}>
      <span>{race?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

vi.mock('../2024/rules/races/RaceItem2024', () => ({
  default: vi.fn(({ race, expand, onExpand }) => (
    <div data-testid={`race-2024-${race?.name}`}>
      <span>{race?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

describe('Races', () => {
  const mockRaces = [
    { index: 'hill-dwarf', name: 'Hill Dwarf' },
    { index: 'mountain-dwarf', name: 'Mountain Dwarf' },
  ];

  beforeEach(() => {
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
    vi.clearAllMocks();
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('shows loading message when loading', () => {
    useVersionedDataState.loading = true;
    renderWithRouter(<Races />);
    expect(screen.getByText('Loading races...')).toBeInTheDocument();
  });

  it('renders page header', async () => {
    await act(async () => {
      useVersionedDataState.data = mockRaces;
      renderWithRouter(<Races />);
    });
    expect(screen.getByText('Races')).toBeInTheDocument();
  });

  it('renders all races', async () => {
    await act(async () => {
      useVersionedDataState.data = mockRaces;
      renderWithRouter(<Races />);
    });
    expect(screen.getByTestId('race-hill-dwarf')).toBeInTheDocument();
    expect(screen.getByTestId('race-mountain-dwarf')).toBeInTheDocument();
  });

  it('renders each race index exactly once as a DOM id under 5e (card carries it; wrapper must not duplicate)', async () => {
    await act(async () => {
      useVersionedDataState.data = mockRaces;
      renderWithRouter(<Races />);
    });
    // Regression lock: the 5e list wrapper used to carry id={race.index},
    // identical to the card's own id (duplicate nested DOM ids — invalid
    // HTML; the same class d83b305 cleaned in spells/monsters/equipment).
    // Only the card carries the id now, so each index must appear exactly
    // once — re-adding a wrapper id flips the count to 2 and fails.
    expect(document.querySelectorAll('#hill-dwarf')).toHaveLength(1);
    expect(document.querySelectorAll('#mountain-dwarf')).toHaveLength(1);
  });

  it('expands the toggled race card — .card.active carries the race index', async () => {
    await act(async () => {
      useVersionedDataState.data = mockRaces;
      renderWithRouter(<Races />);
    });
    fireEvent.click(screen.getAllByText('Toggle')[0]);
    // Cross-lane-safe expansion read (docs/test-setup-playbook.md): find the
    // expanded card via .card.active and read the id OFF it — never
    // getElementById(index) + classList, which the wrapper id used to shadow.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('hill-dwarf');
  });
});
