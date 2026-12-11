import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { act } from 'react';
import Races from './Races';
import { fetchAndCache } from '../../data/dataServiceCore';
import { scrollIntoView } from '../../data/utils';

const useVersionedDataState = { data: [], loading: false };
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

// importOriginal + spread: useVersionGatedDeepLinkTarget also imports
// getVersionedDataConfig from this module — a full replacement would leave
// that export undefined ("no export defined" crash).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

// The sibling-version lookup in useVersionGatedDeepLinkTarget goes through
// the shared data cache; default resolves to [] (target found in neither
// version) so tests that don't exercise cross-version deep links are inert.
vi.mock('../../data/dataServiceCore', () => ({
  fetchAndCache: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

// No utils/localStorage mock: the lane no longer touches storage at all (the
// vestigial racesFilter mount-seed write was deleted — nothing ever read it
// back), so the old full-replacement mock with its invented RACES_FILTER key
// (the tautological anti-pattern docs/test-setup-playbook.md flags) is gone.
// The "never a raw localStorage write" lock below asserts against the REAL
// jsdom localStorage instead of a mock's call log.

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

// Async factory: the card id must come from the REAL slugifyRaceName (not a
// hand-rolled lowercase/replace clone — docs/test-setup-playbook.md: never
// mock constant logic with invented values). id + active class mirror the
// real RaceItem2024 card contract: the card carries id={slugifyRaceName(name)}
// and toggles .active with expand. (The 2024 list wrapper carries the RAW
// display name — a different string, so no id duplication.)
vi.mock('../2024/rules/races/RaceItem2024', async () => {
  const { slugifyRaceName } = await import('../../utils/raceUtils');
  return {
    default: vi.fn(({ race, expand, onExpand }) => (
      <div
        id={slugifyRaceName(race?.name)}
        className={expand ? 'card active' : 'card'}
        data-testid={`race-2024-${race?.name}`}
      >
        <span>{race?.name}</span>
        <button onClick={() => onExpand(!expand)}>Toggle</button>
      </div>
    )),
  };
});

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

// Regression: bug-races-deeplink-missing-version-gated-notice — a ?index= race
// that exists only in the OTHER rule version's dataset (5e-only Half-Elf under
// 2024; 2024-only Aasimar under 5e — the race rosters are asymmetric) rendered
// no card AND no notice: a silent no-op. Mirrors the Feats.jsx wiring: the
// lane renders VersionGatedContentNotice whose switch action goes through the
// RuleVersionContext setter (never a raw localStorage write). The races lane
// adds a twist the other lanes don't have: 2024 races carry no `index` field
// and key on the slugified name, so the hook's matcher handles BOTH keying
// schemes (see useVersionGatedDeepLinkTarget.test.js).
describe('Races — version-gated deep-link notice', () => {
  // Real data shapes: 5e races carry an `index`; 2024/races.json entries have
  // none and key on the slugified name.
  const halfElf = { index: 'half-elf', name: 'Half-Elf' };       // 5e-only
  const dragonborn5e = { index: 'dragonborn', name: 'Dragonborn' };
  const aasimar = { name: 'Aasimar' };                            // 2024-only
  const dragonborn2024 = { name: 'Dragonborn' };                  // both versions

  // Fresh element per render: the real app REMOUNTS the routed subtree on a
  // rule-version change (App.jsx keys the ErrorBoundary catcher on
  // ruleVersion), so tests that swap versions must unmount + render fresh
  // (docs/test-setup-playbook.md version-swap remount pitfall).
  const racesElement = (path) => (
    <MemoryRouter initialEntries={[path]}><Races /></MemoryRouter>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    mockRuleVersionState.ruleVersion = '5e';
    mockRuleVersionState.setRuleVersion = vi.fn();
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    fetchAndCache.mockImplementation(() => Promise.resolve([]));
  });

  it('renders a version-aware notice for a 5e-only race under 2024', async () => {
    mockRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [aasimar, dragonborn2024]; // 2024 dataset — no Half-Elf
    fetchAndCache.mockImplementation((key) =>
      Promise.resolve(key === 'races' ? [halfElf] : []));

    render(racesElement('/rules/races?index=half-elf'));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent('Half-Elf');
    expect(notice).toHaveTextContent('5e rules');
    expect(notice).toHaveTextContent('The app is set to 2024');
    expect(screen.getByTestId('version-gated-switch')).toHaveTextContent('Switch to 5e');
    // The target card cannot exist under the active version — the notice is
    // the only signal (previously a silent no-op).
    expect(document.querySelector('#half-elf')).toBeNull();
  });

  it('symmetrically: a 2024-only race under 5e gets 2024 wording — the sibling lookup matches the name slug with no index field', async () => {
    useVersionedDataState.data = [halfElf, dragonborn5e]; // 5e dataset — no Aasimar
    fetchAndCache.mockImplementation((key) =>
      Promise.resolve(key === 'races2024' ? [aasimar] : []));

    render(racesElement('/rules/races?index=aasimar'));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent('Aasimar');
    expect(notice).toHaveTextContent('2024 rules');
    expect(notice).toHaveTextContent('The app is set to 5e');
    expect(screen.getByTestId('version-gated-switch')).toHaveTextContent('Switch to 2024');
  });

  it('switch action goes through the context setter — never a raw localStorage write', async () => {
    useVersionedDataState.data = [halfElf, dragonborn5e];
    fetchAndCache.mockImplementation(() => Promise.resolve([aasimar]));

    render(racesElement('/rules/races?index=aasimar'));
    await screen.findByTestId('version-gated-content-notice');

    fireEvent.click(screen.getByTestId('version-gated-switch'));

    expect(mockRuleVersionState.setRuleVersion).toHaveBeenCalledWith('2024');
    // Real jsdom localStorage (no storage mock in this file): the switch must
    // go through the context setter, never a raw write to the ruleVersion key.
    expect(localStorage.getItem('ruleVersion')).toBeNull();
  });

  it('after the version swaps, the notice is gone, the target card renders expanded, and the lane scrolls to it', async () => {
    useVersionedDataState.data = [halfElf, dragonborn5e]; // 5e dataset — no Aasimar
    fetchAndCache.mockImplementation(() => Promise.resolve([aasimar]));

    const { unmount } = render(racesElement('/rules/races?index=aasimar'));
    await screen.findByTestId('version-gated-content-notice');
    // Drop any pre-switch calls: the 5e render never resolves the target, so
    // the lane's scroll effect stays silent until the post-switch remount.
    scrollIntoView.mockClear();

    // Simulate the post-switch state: version + version-scoped data swapped.
    // The real app remounts the subtree on a version change (keyed
    // ErrorBoundary catcher), so unmount + fresh render mirrors that.
    mockRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [aasimar, dragonborn2024];
    unmount();
    render(racesElement('/rules/races?index=aasimar'));

    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('aasimar'));
    // Cross-lane-safe expansion read: .card.active carries the slugified id.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('aasimar');
  });

  it('renders no notice for an in-version name-keyed target under 2024 — no false-positive gated notice, no sibling fetch', async () => {
    mockRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [aasimar, dragonborn2024];

    render(racesElement('/rules/races?index=dragonborn'));

    // The lane's own scroll effect proves the target resolved in the ACTIVE
    // dataset via the name slug; the sibling lookup must never run — an
    // index-only matcher would find dragonborn in the 5e sibling and render a
    // notice for a race that IS in the active version.
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('dragonborn'));
    expect(fetchAndCache).not.toHaveBeenCalled();
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('dragonborn');
  });

  it('renders no notice for an in-version index-keyed target under 5e', async () => {
    useVersionedDataState.data = [halfElf, dragonborn5e];

    render(racesElement('/rules/races?index=half-elf'));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('half-elf'));
    expect(fetchAndCache).not.toHaveBeenCalled();
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('half-elf');
  });

  it('renders no notice when the target is absent from BOTH versions', async () => {
    useVersionedDataState.data = [halfElf, dragonborn5e];
    fetchAndCache.mockImplementation(() => Promise.resolve([aasimar]));

    render(racesElement('/rules/races?index=nonexistent'));

    // Let the sibling lookup settle before asserting silence.
    await waitFor(() => expect(fetchAndCache).toHaveBeenCalled());
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
  });
});
