import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { act } from 'react';
import Races2024 from './Races2024';

const use2024RacesState = { data: [], loading: false };
const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();

vi.mock('../../../../data/dataService', () => ({
  use2024Races: vi.fn(() => use2024RacesState),
}));

vi.mock('../../../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

vi.mock('../../../../utils/localStorage', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    // Do NOT mock LOCAL_STORAGE_KEYS: the component derives its key from the
    // real BASE key (LOCAL_STORAGE_KEYS.RACES_FILTER) via the real
    // getVersionedStorageKey(..., '2024'), so the assertions below lock the
    // ACTUAL storage key strings ('racesFilter2024') instead of fiction.
    getLocalStorageItem: (...args) => mockGetLocalStorageItem(...args),
    setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
  };
});

vi.mock('./RaceItem2024', () => ({
  default: vi.fn(({ race }) => (
    <div data-testid={`race-2024-${race?.index}`}>
      <span>{race?.name}</span>
    </div>
  )),
}));

describe('Races2024', () => {
  const mockRaces = [
    { name: 'Human', index: 'human' },
    { name: 'Elf', index: 'elf' },
  ];

  beforeEach(() => {
    use2024RacesState.data = [];
    use2024RacesState.loading = false;
    vi.clearAllMocks();
    // clearAllMocks does not reset mockReturnValue, so reset it explicitly
    // to prevent a saved filter from leaking between tests
    mockGetLocalStorageItem.mockReturnValue(null);
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('shows loading message when loading', () => {
    use2024RacesState.loading = true;
    renderWithRouter(<Races2024 />);
    expect(screen.getByText(/Loading 2024 races/)).toBeInTheDocument();
  });

  it('renders page header', async () => {
    await act(async () => {
      use2024RacesState.data = mockRaces;
      renderWithRouter(<Races2024 />);
    });
    expect(screen.getByText('Races')).toBeInTheDocument();
  });

  it('renders race items', async () => {
    await act(async () => {
      use2024RacesState.data = mockRaces;
      renderWithRouter(<Races2024 />);
    });
    expect(screen.getByTestId('race-2024-human')).toBeInTheDocument();
    expect(screen.getByTestId('race-2024-elf')).toBeInTheDocument();
  });

  // Regression: the component used to reference LOCAL_STORAGE_KEYS.RACES_FILTER_2024,
  // which does not exist, so every read/write resolved to the literal localStorage
  // key "undefined" and collided with the other 2024-only pages (Feats2024,
  // Spells2024) sharing that one key.
  it('seeds the versioned 2024 filter key and never the literal "undefined" key', () => {
    renderWithRouter(<Races2024 />);

    expect(mockGetLocalStorageItem).toHaveBeenCalledWith('racesFilter2024');
    expect(mockSetLocalStorageItem).toHaveBeenCalledWith('racesFilter2024', { category: 'All' });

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
