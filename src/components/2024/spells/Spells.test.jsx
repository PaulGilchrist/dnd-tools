import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import Spells2024 from './Spells';

// NOTE: Spells2024 is currently orphaned dead code — App.jsx redirects
// /2024/spells to the unified /spells lane (components/spells/Spells.jsx) and
// nothing imports this container. This test locks its storage-key contract
// ('spellFilter2024') so the component stays consistent if it is ever revived.

// Create mock functions at module level
const mockUse2024Spells = vi.fn();
const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();
const mockScrollIntoView = vi.fn();

vi.mock('../../../data/dataService', () => ({
  use2024Spells: (...args) => mockUse2024Spells(...args),
}));

vi.mock('react-router-dom', () => ({
  useSearchParams: vi.fn(() => [new URLSearchParams(), vi.fn()]),
}));

vi.mock('../../../utils/localStorage', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    // Do NOT mock LOCAL_STORAGE_KEYS: the component derives its key from the
    // real BASE key (LOCAL_STORAGE_KEYS.SPELL_FILTER) via the real
    // getVersionedStorageKey(..., '2024'), so the assertions below lock the
    // ACTUAL storage key strings ('spellFilter2024') instead of fiction.
    getLocalStorageItem: (...args) => mockGetLocalStorageItem(...args),
    setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
  };
});

vi.mock('../../../data/utils', () => ({
  scrollIntoView: (...args) => mockScrollIntoView(...args),
}));

vi.mock('../../../hooks/useSpellFilter', () => ({
  filterSpells: vi.fn(() => true),
}));

vi.mock('../../../hooks/useSpellPersistence', () => ({
  useSpellPersistence: () => ({
    knownSpells: [],
    preparedSpells: [],
    addKnown: vi.fn(),
    removeKnown: vi.fn(),
    addPrepared: vi.fn(),
    removePrepared: vi.fn(),
  }),
}));

vi.mock('./Spell', () => ({
  default: () => <div data-testid="spell-2024">Spell</div>,
}));

vi.mock('./SpellFilter', () => ({
  default: () => <div data-testid="spell-filter">SpellFilter</div>,
}));

describe('Spells2024', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // clearAllMocks does not reset mockReturnValue, so reset it explicitly
    // to prevent a saved filter from leaking between tests
    mockGetLocalStorageItem.mockReturnValue(null);
    mockUse2024Spells.mockReturnValue({ data: [], loading: false });
  });

  it('renders the filter form and spells list', () => {
    render(<Spells2024 />);
    expect(screen.getByTestId('spell-filter')).toBeInTheDocument();
  });

  // Regression: the component used to reference LOCAL_STORAGE_KEYS.SPELL_FILTER_2024,
  // which does not exist, so every read/write resolved to the literal localStorage
  // key "undefined" and collided with the other 2024-only pages (Feats2024,
  // Races2024) sharing that one key.
  it('uses the versioned 2024 key and never the literal "undefined" key', () => {
    render(<Spells2024 />);

    expect(mockGetLocalStorageItem).toHaveBeenCalledWith('spellFilter2024');
    expect(mockSetLocalStorageItem).toHaveBeenCalledWith('spellFilter2024', expect.any(Object));

    for (const [key] of mockGetLocalStorageItem.mock.calls) {
      expect(typeof key).toBe('string');
      expect(key).not.toBe('undefined');
    }
    for (const [key] of mockSetLocalStorageItem.mock.calls) {
      expect(typeof key).toBe('string');
      expect(key).not.toBe('undefined');
    }
  });
});