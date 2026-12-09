import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import Feats2024 from './Feats2024';

// Create mock functions at module level
const mockUse2024Feats = vi.fn();
const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();
const mockScrollIntoView = vi.fn();

vi.mock('../../../data/dataService', () => ({
  use2024Feats: (...args) => mockUse2024Feats(...args),
}));

vi.mock('react-router-dom', () => ({
  useLocation: vi.fn(() => ({ pathname: '/feats-2024', search: '' })),
  useSearchParams: vi.fn(() => [new URLSearchParams(), vi.fn()]),
}));

vi.mock('../../../utils/localStorage', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    // Do NOT mock LOCAL_STORAGE_KEYS: the component derives its key from the
    // real BASE key (LOCAL_STORAGE_KEYS.FEAT_FILTER) via the real
    // getVersionedStorageKey(..., '2024'), so the assertions below lock the
    // ACTUAL storage key strings ('featFilter2024') instead of fiction.
    getLocalStorageItem: (...args) => mockGetLocalStorageItem(...args),
    setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
  };
});

vi.mock('../../../data/utils', () => ({
  scrollIntoView: (...args) => mockScrollIntoView(...args),
}));

vi.mock('./Feat2024', () => ({
  default: vi.fn(() => <div data-testid="feat-2024">Feat2024</div>),
}));

vi.mock('./Feat2024Filter', () => ({
  default: vi.fn(() => <div data-testid="feat-filter">FeatFilter</div>),
}));

describe('Feats2024', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // clearAllMocks does not reset mockReturnValue, so reset it explicitly
    // to prevent a saved filter from leaking between tests
    mockGetLocalStorageItem.mockReturnValue(null);
    mockUse2024Feats.mockReturnValue({ data: [], loading: false });
  });

  it('shows loading state when data is loading', () => {
    mockUse2024Feats.mockReturnValue({ data: undefined, loading: true });
    render(<Feats2024 />);
    expect(screen.getByText(/Loading 2024 feats/)).toBeInTheDocument();
  });

  it('renders feats when data loads', () => {
    const mockFeats = [
      { name: 'Alert', type: 'General', repeatable: false },
    ];
    mockUse2024Feats.mockReturnValue({ data: mockFeats, loading: false });
    
    render(<Feats2024 />);
    expect(screen.getByTestId('feat-2024')).toBeInTheDocument();
  });

  it('renders filter form', () => {
    render(<Feats2024 />);
    expect(screen.getByTestId('feat-filter')).toBeInTheDocument();
  });

  it('loads saved filter from localStorage', () => {
    const savedFilter = {
      name: 'test',
      type: 'General',
      repeatable: 'All',
      minLevel: 0,
      abilityScore: 'All'
    };
    mockGetLocalStorageItem.mockReturnValue(savedFilter);
    mockUse2024Feats.mockReturnValue({ data: [], loading: false });
    
    render(<Feats2024 />);
    expect(mockGetLocalStorageItem).toHaveBeenCalledWith('featFilter2024');
  });

  it('saves filter to localStorage on change', () => {
    mockUse2024Feats.mockReturnValue({ data: [], loading: false });
    
    render(<Feats2024 />);
    
    // The component should save filter to localStorage on mount
    expect(mockSetLocalStorageItem).toHaveBeenCalledWith('featFilter2024', expect.any(Object));
  });

  // Regression: the component used to reference LOCAL_STORAGE_KEYS.FEAT_FILTER_2024,
  // which does not exist, so every read/write resolved to the literal localStorage
  // key "undefined" and collided with the other 2024-only pages (Races2024,
  // Spells2024) sharing that one key.
  it('uses the versioned 2024 key and never the literal "undefined" key', () => {
    mockUse2024Feats.mockReturnValue({ data: [], loading: false });

    render(<Feats2024 />);

    expect(mockGetLocalStorageItem).toHaveBeenCalledWith('featFilter2024');
    expect(mockSetLocalStorageItem).toHaveBeenCalledWith('featFilter2024', expect.any(Object));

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
