// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import Spells from './Spells';
import { DEFAULT_SPELL_FILTER } from '../../utils/spellFilterDefaults';

// In-form Reset control (2026-12-13 QA backlog): the spells lane renders the
// shared FilterResetControl inside SpellFilter, gated on NON-DEFAULT filter +
// results-present. Mock setup mirrors Spells.test.jsx (the sibling-lane
// recipe); the REAL SpellFilter form renders (unmocked there and here), so
// the control's in-form placement is locked against the real DOM too.
// Persistence rides the filter-change effect (the lane's model) — asserted
// against the mocked setLocalStorageItem, including the version-suffixed key
// split (the ACTIVE version's key converges; the other stays untouched).
const useVersionedDataState = { data: [], loading: false };
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

vi.mock('../../data/dataServiceCore', () => ({
  fetchAndCache: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

vi.mock('./Spell', () => ({
  default: vi.fn(({ spell }) => (
    <div id={spell?.index} data-testid={`spell-${spell?.index}`}>
      <span>{spell?.name}</span>
    </div>
  )),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
  // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
  // through; only the storage functions are replaced with vi.fn instances
  // the tests drive (Spells.test.jsx recipe).
  const actual = await importOriginal();
  const mockGetLocalStorageItem = vi.fn(() => null);
  return {
    ...actual,
    getLocalStorageItem: mockGetLocalStorageItem,
    getLocalStorageList: vi.fn((key) => {
      const value = mockGetLocalStorageItem(key);
      return Array.isArray(value) ? value : [];
    }),
    setLocalStorageItem: vi.fn(),
  };
});

import { getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';

const mockSpells = [
  { index: 'fire-bolt', name: 'Fire Bolt', level: 0, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false },
  { index: 'acid-splash', name: 'Acid Splash', level: 0, school: 'Conjuration', classes: [], casting_time: '1 action', ritual: false },
  { index: 'fireball', name: 'Fireball', level: 3, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false },
];

const spellsElement = () => (<MemoryRouter><Spells /></MemoryRouter>);

// URL probe (Spells.test.jsx pattern): the router's location is the only URL
// authority under MemoryRouter — the reset's param-strip contract is read
// back through it.
function UrlParamsProbe() {
  const [searchParams] = useSearchParams();
  return (
    <div data-testid="url-params">
      {[...searchParams.entries()].map(([key, value]) => `${key}=${value}`).join('&')}
    </div>
  );
}

const probedUrlElement = (query) => (
  <MemoryRouter initialEntries={[`/spells?${query}`]}>
    <Spells />
    <UrlParamsProbe />
  </MemoryRouter>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);

const seedFilter = (filter) => {
  getLocalStorageItem.mockImplementation((key) => (key === 'spellFilter' ? filter : null));
};

describe('Spells — in-form Reset control (FilterResetControl)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('renders no control at defaults — the default state gains zero noise', () => {
    render(spellsElement());

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
  });

  it('renders the control INSIDE the filter form when the filter is non-default and matches results', () => {
    seedFilter({ ...DEFAULT_SPELL_FILTER, name: 'fire' });

    render(spellsElement());

    const control = screen.getByTestId('filter-reset-control');
    expect(control).toBeInTheDocument();
    // Inside the lane's real filter form (the REAL SpellFilter renders here).
    expect(control.closest('form.filter-form')).not.toBeNull();
  });

  it('clicking resets every field to defaults, restores the full roster, and persists under the ACTIVE version key only', () => {
    // Two fields off-default, still matching (Fireball is level 3 and named
    // "fire*") — the results-present leg of the gate.
    seedFilter({ ...DEFAULT_SPELL_FILTER, name: 'fire', levelMin: 3 });

    render(spellsElement());
    expect(screen.getByTestId('spell-fireball')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-acid-splash')).not.toBeInTheDocument();
    setLocalStorageItem.mockClear(); // drop the mount-time seed write

    fireEvent.click(screen.getByTestId('filter-reset-control'));

    // UI readback: every field back to defaults, roster back to the full set ...
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(document.querySelector('#levelMin')).toHaveValue(0);
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    expect(screen.getByTestId('spell-fireball')).toBeInTheDocument();
    // ... persisted via the filter-change effect under the ACTIVE (5e) key ...
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', DEFAULT_SPELL_FILTER);
    // ... and the OTHER version's key untouched (version-suffixed split).
    expect(setLocalStorageItem).not.toHaveBeenCalledWith('spellFilter2024', expect.anything());
    // The control disappears again at defaults.
    expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
  });

  it('resets through the URL-loaded path too: filter params strip while ?index= survives (EmptyFilterState reset contract)', () => {
    // URL params take precedence at mount (loadSpellFilter) — the same
    // resetSpellFilters handler serves both paths.
    render(probedUrlElement('name=fire&index=fire-bolt'));

    expect(screen.getByTestId('filter-reset-control')).toBeInTheDocument();
    setLocalStorageItem.mockClear();

    fireEvent.click(screen.getByTestId('filter-reset-control'));

    expect(urlParams().get('name')).toBeNull();
    expect(urlParams().get('index')).toBe('fire-bolt');
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', DEFAULT_SPELL_FILTER);
  });

  it('renders no control on a zero-match — the EmptyFilterState Reset is the sole affordance', () => {
    seedFilter({ ...DEFAULT_SPELL_FILTER, name: 'zzz-no-match' });

    render(spellsElement());

    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /reset filters/i })).toHaveLength(1);
  });
});