// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { act } from 'react';
import Races from './Races';
import { fetchAndCache } from '../../data/dataServiceCore';
import { scrollIntoView } from '../../data/utils';

// Race-tier coverage for the Races lane. Delegated to sibling files (do NOT
// duplicate here):
//  • loading/error branches + retry — Races.dataError.test.jsx
//  • deep-link case/version insensitivity + toggle URL round-trip —
//    Races.deepLink.test.jsx
//  • subrace-tier deep links, 5e wrapper-id uniqueness, unresolvable ?index=
//    silent no-op, storage-silent mount — Races.subraceDeepLink.test.jsx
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
// is gone. The "never a raw localStorage write" lock below asserts against
// the REAL jsdom localStorage instead of a mock's call log.

vi.mock('./RaceItem', () => ({
  default: vi.fn(({ race, expand, onExpand }) => (
    // id + active class mirror the real RaceItem card contract: the card
    // element carries id={race.index} and toggles .active with expand — the
    // 5e list wrapper must not duplicate the id.
    <div id={race?.index} className={expand ? 'card active' : 'card'} data-testid={`race-${race?.index}`}>
      <span>{race?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

// Async factory: the card id must come from the REAL slugifyRaceName (not a
// hand-rolled lowercase/replace clone — docs/test-setup-playbook.md: never
// mock constant logic with invented values). id + active class mirror the
// real RaceItem2024 card contract. (The 2024 list wrapper carries the RAW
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

  it('renders the page header and every race card', async () => {
    await act(async () => {
      useVersionedDataState.data = mockRaces;
      render(<MemoryRouter><Races /></MemoryRouter>);
    });
    expect(screen.getByRole('heading', { name: 'Races' })).toBeInTheDocument();
    expect(screen.getByTestId('race-hill-dwarf')).toBeInTheDocument();
    expect(screen.getByTestId('race-mountain-dwarf')).toBeInTheDocument();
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
// schemes (see useVersionGatedDeepLinkTarget.test.js). Subrace-tier notices
// live in Races.subraceDeepLink.test.jsx.
describe('Races — version-gated deep-link notice (race tier)', () => {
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

  // Both directions of the asymmetric rosters, and both keying schemes: the
  // 5e-only lookup matches race.index; the 2024-only lookup matches the
  // slugified name (no index field).
  it.each([
    {
      label: 'a 5e-only race under 2024',
      version: '2024',
      data: [aasimar, dragonborn2024], // 2024 dataset — no Half-Elf
      param: 'half-elf',
      fetchKey: 'races',
      sibling: [halfElf],
      raceName: 'Half-Elf',
      contentVersion: '5e',
    },
    {
      label: 'a 2024-only race under 5e (name slug, no index field)',
      version: '5e',
      data: [halfElf, dragonborn5e], // 5e dataset — no Aasimar
      param: 'aasimar',
      fetchKey: 'races2024',
      sibling: [aasimar],
      raceName: 'Aasimar',
      contentVersion: '2024',
    },
  ])('renders a version-aware notice for $label', async ({
    version, data, param, fetchKey, sibling, raceName, contentVersion,
  }) => {
    mockRuleVersionState.ruleVersion = version;
    useVersionedDataState.data = data;
    fetchAndCache.mockImplementation((key) =>
      Promise.resolve(key === fetchKey ? sibling : []));

    render(racesElement(`/rules/races?index=${param}`));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent(raceName);
    expect(notice).toHaveTextContent(`${contentVersion} rules`);
    expect(notice).toHaveTextContent(`The app is set to ${version}`);
    expect(screen.getByTestId('version-gated-switch')).toHaveTextContent(`Switch to ${contentVersion}`);
    // The target card cannot exist under the active version — the notice is
    // the only signal (previously a silent no-op).
    expect(document.getElementById(param)).toBeNull();
  });

  it('switch action goes through the context setter (never a raw localStorage write), and after the swap the notice is gone and the target card renders expanded and scrolled to', async () => {
    useVersionedDataState.data = [halfElf, dragonborn5e]; // 5e dataset — no Aasimar
    fetchAndCache.mockImplementation(() => Promise.resolve([aasimar]));

    const { unmount } = render(racesElement('/rules/races?index=aasimar'));
    await screen.findByTestId('version-gated-content-notice');
    // Drop any pre-switch calls: the 5e render never resolves the target, so
    // the lane's scroll effect stays silent until the post-switch remount.
    scrollIntoView.mockClear();

    fireEvent.click(screen.getByTestId('version-gated-switch'));

    // The switch must go through the context setter, never a raw write to the
    // ruleVersion key (real jsdom localStorage — no storage mock in this file).
    expect(mockRuleVersionState.setRuleVersion).toHaveBeenCalledWith('2024');
    expect(localStorage.getItem('ruleVersion')).toBeNull();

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

  // Negative path, both keying schemes: a target that IS in the active version
  // must not trigger the sibling fetch or a false-positive notice — an
  // index-only matcher would find dragonborn in the 5e sibling and gate a race
  // that is present.
  it.each([
    {
      label: 'name-keyed target under 2024',
      version: '2024',
      data: [aasimar, dragonborn2024],
      param: 'dragonborn',
    },
    {
      label: 'index-keyed target under 5e',
      version: '5e',
      data: [halfElf, dragonborn5e],
      param: 'half-elf',
    },
  ])('renders no notice for an in-version $label — no sibling fetch, card expands and scrolls', async ({
    version, data, param,
  }) => {
    mockRuleVersionState.ruleVersion = version;
    useVersionedDataState.data = data;

    render(racesElement(`/rules/races?index=${param}`));

    // The lane's own scroll effect proves the target resolved in the ACTIVE
    // dataset.
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith(param));
    expect(fetchAndCache).not.toHaveBeenCalled();
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe(param);
  });
});