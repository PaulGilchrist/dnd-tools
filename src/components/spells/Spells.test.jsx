import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Spells from './Spells';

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

vi.mock('./Spell', () => ({
  default: vi.fn(({ spell }) => (
    <div data-testid={`spell-${spell?.index}`}>
      <span>{spell?.name}</span>
      <span>Known: {String(spell?.known)}</span>
      <span>Prepared: {String(spell?.prepared)}</span>
      <span>Bookmarked: {String(spell?.bookmarked)}</span>
    </div>
  )),
}));

vi.mock('../../utils/localStorage', () => {
  const mockGetLocalStorageItem = vi.fn(() => null);
  return {
    LOCAL_STORAGE_KEYS: {
      SPELL_FILTER: 'spellFilter',
      SPELLS_KNOWN: 'spellsKnown',
      SPELLS_PREPARED: 'spellsPrepared',
      SPELLS_BOOKMARKED: 'spellsBookmarked',
    },
    getVersionedStorageKey: vi.fn((baseKey, ruleVersion) => {
      if (ruleVersion === '2024') {
        return `${baseKey}2024`;
      }
      return baseKey;
    }),
    getLocalStorageItem: mockGetLocalStorageItem,
    // Mirrors the real implementation: array passthrough, wrong-type -> []
    getLocalStorageList: vi.fn((key) => {
      const value = mockGetLocalStorageItem(key);
      return Array.isArray(value) ? value : [];
    }),
    setLocalStorageItem: vi.fn(),
    // Mirrors the real implementation: defaults win for missing/null fields
    sanitizeFilter: (defaults, saved) => {
      if (!saved) return { ...defaults };
      const result = { ...defaults };
      for (const key of Object.keys(defaults)) {
        if (Object.prototype.hasOwnProperty.call(saved, key) && saved[key] != null) {
          result[key] = saved[key];
        }
      }
      return result;
    },
  };
});

import { getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';

const mockSpells = [
  { index: 'fire-bolt', name: 'Fire Bolt', level: 0, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false },
  { index: 'acid-splash', name: 'Acid Splash', level: 0, school: 'Conjuration', classes: [], casting_time: '1 action', ritual: false },
];

// Fresh element per render/rerender: rerendering with the SAME element
// reference makes React bail out of re-rendering the subtree, so the mocked
// useRuleVersion change would never be picked up.
const spellsElement = () => (<MemoryRouter><Spells /></MemoryRouter>);

// Regression: bug-version-toggle-spells-state-bleed — toggling the rule
// version while on /spells must swap the visible filter/known/prepared/
// bookmarked state to the newly-active version's persisted lists, and the
// save-filter effect must never write the previous version's filter into
// the newly-active version's key (demonstrated data loss + filter clobber).
describe('Spells — rule version toggle state reload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('reloads the saved filter from the newly-active version key when the rule version toggles', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter2024') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'fire', status: 'All' };
      }
      if (key === 'spellFilter') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'acid', status: 'All' };
      }
      return null;
    });
    mockRuleVersionState.ruleVersion = '2024';

    const { rerender } = render(spellsElement());
    expect(screen.getByLabelText('Name')).toHaveValue('fire');

    mockRuleVersionState.ruleVersion = '5e';
    rerender(spellsElement());
    expect(screen.getByLabelText('Name')).toHaveValue('acid');
  });

  it('never persists the previous version filter into the 5e key when toggling 2024->5e', () => {
    const filter2024 = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'fire', status: 'All' };
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter2024') return filter2024;
      if (key === 'spellFilter') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'acid', status: 'All' };
      }
      return null;
    });
    mockRuleVersionState.ruleVersion = '2024';

    const { rerender } = render(spellsElement());

    setLocalStorageItem.mockClear(); // drop the mount-time seed write
    mockRuleVersionState.ruleVersion = '5e';
    rerender(spellsElement());

    const writesTo5eKey = setLocalStorageItem.mock.calls.filter(([key]) => key === 'spellFilter');
    expect(writesTo5eKey.length).toBeGreaterThan(0);
    for (const [, value] of writesTo5eKey) {
      expect(value).not.toEqual(filter2024);
      expect(value.name).toBe('acid');
    }
  });

  it('never persists the 5e filter into spellFilter2024 when toggling 5e->2024', () => {
    const filter5e = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'mage armor', status: 'All' };
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return filter5e;
      if (key === 'spellFilter2024') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'shield', status: 'All' };
      }
      return null;
    });
    mockRuleVersionState.ruleVersion = '5e';

    const { rerender } = render(spellsElement());

    setLocalStorageItem.mockClear();
    mockRuleVersionState.ruleVersion = '2024';
    rerender(spellsElement());

    const writesTo2024Key = setLocalStorageItem.mock.calls.filter(([key]) => key === 'spellFilter2024');
    expect(writesTo2024Key.length).toBeGreaterThan(0);
    for (const [, value] of writesTo2024Key) {
      expect(value).not.toEqual(filter5e);
      expect(value.name).toBe('shield');
    }
  });

  it('swaps known/prepared/bookmarked state to the newly-active version lists on toggle', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellsKnown2024') return ['fire-bolt'];
      if (key === 'spellsPrepared2024') return ['fire-bolt'];
      if (key === 'spellsBookmarked2024') return ['acid-splash'];
      return null; // 5e keys empty
    });
    mockRuleVersionState.ruleVersion = '2024';

    const { rerender } = render(spellsElement());
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Known: true');
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Prepared: true');
    expect(screen.getByTestId('spell-acid-splash')).toHaveTextContent('Bookmarked: true');

    // Toggle to 5e: the 2024 lists must NOT bleed into the 5e view
    mockRuleVersionState.ruleVersion = '5e';
    rerender(spellsElement());
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Known: false');
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Prepared: false');
    expect(screen.getByTestId('spell-acid-splash')).toHaveTextContent('Bookmarked: false');

    // Toggle back to 2024: the stored 2024 lists reload intact (UI matches
    // storage — before the fix Fire Bolt showed Unknown while spellsKnown2024
    // still held ["fire-bolt"], and a later edit destroyed the stored list).
    mockRuleVersionState.ruleVersion = '2024';
    rerender(spellsElement());
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Known: true');
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Prepared: true');
    expect(screen.getByTestId('spell-acid-splash')).toHaveTextContent('Bookmarked: true');
  });
});