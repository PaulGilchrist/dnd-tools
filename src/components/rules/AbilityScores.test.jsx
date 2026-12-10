import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { scrollIntoView } from '../../data/utils';

const useAbilityScoresState = { data: [], loading: false };

vi.mock('../../data/dataService', () => ({
  useAbilityScores: vi.fn(() => useAbilityScoresState),
}));

// The page renders Only5eContentNotice, which reads the rule version from context.
// Mutable-state mock (Only2024ContentNotice.test.jsx pattern): flip the object, then render fresh.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

vi.mock('./AbilityScore', () => ({
  default: vi.fn(({ abilityScore, expand, onExpand }) => (
    // id + active class mirror the real AbilityScore card contract: the card
    // element carries id={abilityScore.index} and toggles .active with expand
    // — the list wrapper must not duplicate the id (id-uniqueness regression
    // lock, docs/test-setup-playbook.md).
    <div id={abilityScore?.index} className={expand ? 'card active' : 'card'} data-testid={`ability-score-${abilityScore?.index}`}>
      <span>{abilityScore?.full_name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

import AbilityScores from './AbilityScores';

// Records every location.search the router lands on so URL round-trip assertions read the actual
// param the page wrote, not the router's internal state (Races.deepLink.test.jsx pattern).
const recordedSearches = [];
function SearchProbe() {
  const { search } = useLocation();
  useEffect(() => { recordedSearches.push(search); }, [search]);
  return null;
}

describe('AbilityScores', () => {
  const mockAbilityScores = [
    { index: 'str', full_name: 'Strength' },
    { index: 'dex', full_name: 'Dexterity' },
  ];

  beforeEach(() => {
    useAbilityScoresState.data = [];
    useAbilityScoresState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
    recordedSearches.length = 0;
    vi.clearAllMocks();
  });

  const renderWithRouter = (component, path = '/') =>
    render(<MemoryRouter initialEntries={[path]}>{component}<SearchProbe /></MemoryRouter>);

  it('shows loading message when loading', () => {
    useAbilityScoresState.loading = true;
    renderWithRouter(<AbilityScores />);
    expect(screen.getByText('Loading ability scores...')).toBeInTheDocument();
  });

  it('renders a list container', () => {
    useAbilityScoresState.data = mockAbilityScores;
    const { container } = renderWithRouter(<AbilityScores />);
    expect(container.querySelector('.list')).toBeInTheDocument();
  });

  it('renders all ability scores', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />);
    expect(screen.getByText('Strength')).toBeInTheDocument();
    expect(screen.getByText('Dexterity')).toBeInTheDocument();
  });

  it('passes correct props to AbilityScore component', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />);
    expect(screen.getByTestId('ability-score-str')).toBeInTheDocument();
    expect(screen.getByTestId('ability-score-dex')).toBeInTheDocument();
  });

  it('renders each ability score index exactly once as a DOM id (card carries it; wrapper must not duplicate)', () => {
    useAbilityScoresState.data = [{ index: 'str', full_name: 'Strength' }, { index: 'dex', full_name: 'Dexterity' }];
    renderWithRouter(<AbilityScores />);
    // Regression lock: the id used to sit ONLY on the list wrapper (the card
    // carried none), so getElementById(index) returned the wrapper — which
    // never toggles .active. The id now lives on the card alone, matching the
    // other expandable lanes (d83b305 pattern), so each index must appear
    // exactly once — re-adding a wrapper id flips the count to 2 and fails.
    expect(document.querySelectorAll('#str')).toHaveLength(1);
    expect(document.querySelectorAll('#dex')).toHaveLength(1);
  });

  it('expands the toggled ability score card — .card.active carries the index', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />);
    fireEvent.click(screen.getAllByText('Toggle')[0]);
    // Cross-lane-safe expansion read (docs/test-setup-playbook.md): find the
    // expanded card via .card.active and read the id OFF it.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('str');
  });

  it('expands card when AbilityScore calls onExpand with true', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />);
    const toggleButtons = screen.getAllByText('Toggle');
    fireEvent.click(toggleButtons[0]);
    expect(screen.getByTestId('ability-score-str')).toBeInTheDocument();
  });

  it('renders the 5e-content notice when the rule version is 2024', () => {
    useAbilityScoresState.data = mockAbilityScores;
    mockRuleVersionState.ruleVersion = '2024';
    renderWithRouter(<AbilityScores />);
    const notice = screen.getByTestId('only-5e-content-notice');
    expect(notice).toBeInTheDocument();
    expect(notice).toHaveTextContent('no 2024 counterpart');
    expect(screen.getByText('Strength')).toBeInTheDocument();
  });

  it('renders no notice when the rule version is 5e', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />);
    expect(screen.queryByTestId('only-5e-content-notice')).toBeNull();
    expect(screen.getByText('Strength')).toBeInTheDocument();
  });

  // --- Deep-link parity (?index= read + expand→URL write), mirroring Races.deepLink.test.jsx ---

  it('expands and scrolls to the card for a ?index= deep link on cold load', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />, '/rules/ability-scores?index=str');
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('str');
    expect(scrollIntoView).toHaveBeenCalledWith('str');
  });

  it('writes ?index= to the URL when a card is expanded', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />, '/rules/ability-scores');
    fireEvent.click(screen.getAllByText('Toggle')[0]);
    expect(recordedSearches[recordedSearches.length - 1]).toBe('?index=str');
    expect(scrollIntoView).toHaveBeenCalledWith('str');
  });

  it('clears ?index= when the expanded card is collapsed', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />, '/rules/ability-scores?index=str');
    expect(document.querySelector('.card.active').id).toBe('str');
    fireEvent.click(screen.getAllByText('Toggle')[0]);
    expect(recordedSearches[recordedSearches.length - 1]).toBe('');
    expect(document.querySelector('.card.active')).toBeNull();
  });

  it('does not expand or scroll for a ?index= that matches no ability score', () => {
    useAbilityScoresState.data = mockAbilityScores;
    renderWithRouter(<AbilityScores />, '/rules/ability-scores?index=nonexistent');
    expect(document.querySelector('.card.active')).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
