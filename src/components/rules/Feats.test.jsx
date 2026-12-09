import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../hooks/useVersionedData', () => ({
  useVersionedData: vi.fn(() => useVersionedDataState),
}));

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => useRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

// Spread ...actual and mock only FUNCTIONS: LOCAL_STORAGE_KEYS, getVersionedStorageKey,
// and sanitizeFilter come from the real module so key assertions test the real derived
// strings (docs/test-setup-playbook.md: "Never mock constant modules with invented values").
vi.mock('../../utils/localStorage', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getLocalStorageItem: vi.fn(() => null),
    setLocalStorageItem: vi.fn(),
  };
});

vi.mock('../2024/feats/Feat2024', () => ({
  default: vi.fn(({ feat, expand, onExpand }) => (
    <div data-testid={`feat2024-${feat?.name}`}>
      <span>{feat?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

vi.mock('../2024/feats/Feat2024Filter', () => ({
  default: vi.fn(({ onFilterChange }) => (
    <div data-testid="feat2024-filter">
      <button
        onClick={() => onFilterChange({ name: 'Alert', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' })}
      >
        Change filter
      </button>
    </div>
  )),
}));

vi.mock('./Feat', () => ({
  default: vi.fn(({ feat, expand, onExpand }) => (
    <div data-testid={`feat-${feat?.index}`}>
      <span>{feat?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

import Feats from './Feats';
import { getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';

describe('Feats', () => {
  const mockFeats5e = [
    { index: 'alert', name: 'Alert' },
    { index: 'great-weapon-master', name: 'Great Weapon Master' },
  ];

  const mockFeats2024 = [
    { name: 'Actor', type: 'General Feat' },
    { name: 'Alert', type: 'General Feat' },
  ];

  beforeEach(() => {
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    useRuleVersionState.ruleVersion = '5e';
    vi.clearAllMocks();
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('shows loading message when loading', () => {
    useVersionedDataState.loading = true;
    renderWithRouter(<Feats />);
    expect(screen.getByText('Loading feats...')).toBeInTheDocument();
  });

  it('renders page header in 5e mode', () => {
    useVersionedDataState.data = mockFeats5e;
    renderWithRouter(<Feats />);
    expect(screen.getByText('Feats')).toBeInTheDocument();
  });

  it('renders all feats in 5e mode', () => {
    useVersionedDataState.data = mockFeats5e;
    renderWithRouter(<Feats />);
    expect(screen.getByText('Alert')).toBeInTheDocument();
    expect(screen.getByText('Great Weapon Master')).toBeInTheDocument();
  });

  it('uses feat index as id in 5e mode', () => {
    useVersionedDataState.data = [{ index: 'alert', name: 'Alert' }];
    renderWithRouter(<Feats />);
    expect(document.getElementById('alert')).toBeInTheDocument();
  });

  it('passes correct props to 5e Feat component', () => {
    useVersionedDataState.data = mockFeats5e;
    renderWithRouter(<Feats />);
    expect(screen.getByTestId('feat-alert')).toBeInTheDocument();
    expect(screen.getByTestId('feat-great-weapon-master')).toBeInTheDocument();
  });

  it('handles feat expansion in 5e mode', () => {
    useVersionedDataState.data = mockFeats5e;
    renderWithRouter(<Feats />);
    const toggleButtons = screen.getAllByText('Toggle');
    fireEvent.click(toggleButtons[0]);
    expect(screen.getByTestId('feat-alert')).toBeInTheDocument();
  });

  it('renders 2024 feats when ruleVersion is 2024', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;
    renderWithRouter(<Feats />);
    expect(screen.getByText('Actor')).toBeInTheDocument();
    expect(screen.getByText('Alert')).toBeInTheDocument();
  });

  it('renders Feat2024Filter when ruleVersion is 2024', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;
    renderWithRouter(<Feats />);
    expect(screen.getByTestId('feat2024-filter')).toBeInTheDocument();
  });

  // NB the card id itself is asserted in Feat2024.test.jsx — Feat2024 is mocked here, so the real
  // `id={slugify(feat.name)}` never renders. What this page owns is passing the same slug as `expand`
  // and as the `?index=` param, which is what makes a multi-word feat deep-linkable at all.
  it('passes a slugified id to Feat2024 in 2024 mode', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [{ name: 'Ability Score Improvement', type: 'General Feat' }];
    renderWithRouter(<Feats />);
    expect(screen.getByTestId('feat2024-Ability Score Improvement')).toBeInTheDocument();
  });

  it('passes correct props to Feat2024 component', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;
    renderWithRouter(<Feats />);
    expect(screen.getByTestId('feat2024-Actor')).toBeInTheDocument();
    expect(screen.getByTestId('feat2024-Alert')).toBeInTheDocument();
  });
});

// Regression: the feats filter UI is 2024-only in practice (5e has no feats in the rules),
// so the persisted filter key must be versioned via getVersionedStorageKey — the same
// pattern Races.jsx (racesFilter -> racesFilter2024) and Spells.jsx (spellFilter ->
// spellFilter2024) use. Pre-fix the page persisted under the unversioned `featFilter` base
// key, colliding with any future 5e feats filter. Assertions use the REAL derived key
// strings (localStorage mock spreads ...actual) — no invented key values.
describe('Feats — versioned filter storage key', () => {
  const mockFeats2024 = [
    { name: 'Actor', type: 'General Feat' },
    { name: 'Alert', type: 'General Feat' },
  ];

  beforeEach(() => {
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    useRuleVersionState.ruleVersion = '5e';
    vi.clearAllMocks();
    // vi.clearAllMocks keeps implementations; restore the default so a
    // previous test's mockImplementation cannot leak into this one.
    getLocalStorageItem.mockImplementation(() => null);
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('reads the saved 2024 filter from featFilter2024, never the unversioned featFilter key', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'featFilter2024') {
        return { name: 'Actor', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };
      }
      return null;
    });

    renderWithRouter(<Feats />);

    expect(getLocalStorageItem).toHaveBeenCalledWith('featFilter2024');
    expect(getLocalStorageItem.mock.calls.map(([key]) => key)).not.toContain('featFilter');
    for (const [key] of getLocalStorageItem.mock.calls) {
      expect(key).not.toBe('undefined');
    }
  });

  it('seeds the default 2024 filter into featFilter2024 when nothing is saved', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;

    renderWithRouter(<Feats />);

    expect(setLocalStorageItem).toHaveBeenCalledWith('featFilter2024', {
      name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All',
    });
    expect(setLocalStorageItem.mock.calls.map(([key]) => key)).not.toContain('featFilter');
    for (const [key] of setLocalStorageItem.mock.calls) {
      expect(key).not.toBe('undefined');
    }
  });

  it('persists filter changes to featFilter2024', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;

    renderWithRouter(<Feats />);
    setLocalStorageItem.mockClear(); // drop the mount-time seed write

    fireEvent.click(screen.getByText('Change filter'));

    expect(setLocalStorageItem).toHaveBeenCalledWith('featFilter2024', {
      name: 'Alert', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All',
    });
    expect(setLocalStorageItem.mock.calls.map(([key]) => key)).not.toContain('featFilter');
    for (const [key] of setLocalStorageItem.mock.calls) {
      expect(key).not.toBe('undefined');
    }
  });

  it('never touches localStorage in 5e mode (the feats filter UI is 2024-only)', () => {
    useVersionedDataState.data = [{ index: 'alert', name: 'Alert' }];

    renderWithRouter(<Feats />);

    expect(getLocalStorageItem).not.toHaveBeenCalled();
    expect(setLocalStorageItem).not.toHaveBeenCalled();
  });
});
