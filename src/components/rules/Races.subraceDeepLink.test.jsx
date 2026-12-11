import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Races from './Races';
import { fetchAndCache } from '../../data/dataServiceCore';
import { scrollIntoView } from '../../data/utils';
import { getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';

// Subrace deep-link improvement: `?index=hill-dwarf` used to be a silent no-op —
// the subrace elements carried no ids and the lane only matched race-level keys.
// Now the subrace elements carry getSubraceKey ids (Subraces.jsx /
// RaceComponents2024.jsx), the lane resolves a race tier THEN a subrace tier, and
// the version-gated matcher keys both tiers. These tests lock subrace resolution +
// DOM-id uniqueness under BOTH versions and regression-lock the race-level links.

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

// importOriginal + spread (playbook): useVersionGatedDeepLinkTarget imports
// getVersionedDataConfig from this module — a full replacement would leave that
// export undefined ("no export defined" crash).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

// The sibling-version lookup in useVersionGatedDeepLinkTarget goes through the
// shared data cache; default resolves to [] (target found in neither version) so
// the notice stays inert unless a test exercises a cross-version target.
vi.mock('../../data/dataServiceCore', () => ({
  fetchAndCache: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => useRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

// importOriginal + selective overrides (playbook): mock only FUNCTIONS — never
// the constant modules (the invented RACES_FILTER key Races.test.jsx used to
// mock was the tautological anti-pattern; deleted with the vestigial seed
// write). The mock stays as the observation seam for the mount-seed regression
// lock below: LOCAL_STORAGE_KEYS and getVersionedStorageKey stay REAL, so a
// re-added write would be recorded under its actual key string.
vi.mock('../../utils/localStorage', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getLocalStorageItem: vi.fn(() => null),
    setLocalStorageItem: vi.fn(),
  };
});

// The card mocks mirror the real card contract (id on the card root, .active when
// expanded — Races.test.jsx pattern) AND render the REAL subrace components inside
// the expanded body, so the id-uniqueness locks see the actual subrace DOM ids.
vi.mock('./RaceItem', async () => {
  const { default: Subraces } = await import('./Subraces');
  return {
    default: vi.fn(({ race, expand, onExpand }) => (
      <div
        id={race?.index}
        className={expand ? 'card active' : 'card'}
        data-testid={`race5e-${race?.index}`}
        data-expand={expand ? 'true' : 'false'}
      >
        <span>{race?.name}</span>
        <button onClick={() => onExpand(!expand)}>Toggle</button>
        {expand && <Subraces subraces={race?.subraces || []} />}
      </div>
    )),
  };
});

vi.mock('../2024/rules/races/RaceItem2024', async () => {
  const { RaceSubraces } = await import('../2024/rules/races/RaceComponents2024');
  const { slugifyRaceName } = await import('../../utils/raceUtils');
  return {
    default: vi.fn(({ race, expand, onExpand }) => (
      <div
        id={slugifyRaceName(race?.name)}
        className={expand ? 'card active' : 'card'}
        data-testid={`race2024-${race?.name}`}
        data-expand={expand ? 'true' : 'false'}
      >
        <span>{race?.name}</span>
        <button onClick={() => onExpand(!expand)}>Toggle</button>
        {expand && <RaceSubraces race={race} />}
      </div>
    )),
  };
});

// Real data shapes: 5e races carry an `index` and most 5e subraces do too
// (Dragonborn's 10 do NOT); 2024 races AND subraces carry no index and key on the
// slugified name.
const dwarf5e = {
  index: 'dwarf',
  name: 'Dwarf',
  subraces: [
    { index: 'hill-dwarf', name: 'Hill Dwarf' },
    { index: 'mountain-dwarf', name: 'Mountain Dwarf' },
  ],
};
const dragonborn5e = {
  index: 'dragonborn',
  name: 'Dragonborn',
  subraces: [{ name: 'Black Dragonborn' }], // no index — name-slug fallback
};
const dwarf2024 = {
  name: 'Dwarf',
  subraces: [
    { name: 'Hill Dwarf' },
    { name: 'Mountain Dwarf' },
  ],
};
const dragonborn2024 = { name: 'Dragonborn' };

describe('Races — subrace deep links', () => {
  // Fresh element per render: the real app REMOUNTS the routed subtree on a
  // rule-version change (App.jsx keys the ErrorBoundary catcher on ruleVersion),
  // so tests that swap versions unmount + render fresh.
  const racesElement = (path) => (
    <MemoryRouter initialEntries={[path]}><Races /></MemoryRouter>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useRuleVersionState.ruleVersion = '5e';
    useRuleVersionState.setRuleVersion = vi.fn();
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    fetchAndCache.mockImplementation(() => Promise.resolve([]));
  });

  it('5e: a subrace key expands the PARENT race and scrolls to the subrace element', async () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e];

    render(racesElement('/rules/races?index=hill-dwarf'));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('hill-dwarf'));
    // Cross-lane-safe expansion read: .card.active carries the race index.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('dwarf');
    // The subrace element — not the parent race — is the scroll target.
    expect(scrollIntoView).not.toHaveBeenCalledWith('dwarf');
    // In-version target (subrace tier): no sibling fetch, no gated notice.
    expect(fetchAndCache).not.toHaveBeenCalled();
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
  });

  it('5e: subrace ids are unique in the rendered document (id-uniqueness lock)', () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e];

    render(racesElement('/rules/races?index=hill-dwarf'));

    // The 5e wrapper carries no id (d83b305 cleanup) — #dwarf is the card alone.
    expect(document.querySelectorAll('#dwarf')).toHaveLength(1);
    expect(document.querySelectorAll('#hill-dwarf')).toHaveLength(1);
    expect(document.querySelectorAll('#mountain-dwarf')).toHaveLength(1);
    expect(document.querySelector('#hill-dwarf')).toHaveClass('subrace-card');
  });

  it('2024: a subrace key expands the parent card and scrolls to the name-derived subrace id', async () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dwarf2024, dragonborn2024];

    render(racesElement('/rules/races?index=hill-dwarf'));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('hill-dwarf'));
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('dwarf');
    expect(scrollIntoView).not.toHaveBeenCalledWith('dwarf');
    expect(fetchAndCache).not.toHaveBeenCalled();
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
  });

  it('2024: subrace ids stay unique against the raw-name wrapper and slug card ids', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dwarf2024, dragonborn2024];

    render(racesElement('/rules/races?index=hill-dwarf'));

    expect(document.querySelectorAll('#hill-dwarf')).toHaveLength(1);
    expect(document.querySelectorAll('#mountain-dwarf')).toHaveLength(1);
    expect(document.querySelector('#hill-dwarf')).toHaveClass('subrace-item');
    // The pre-existing wrapper/card split is intact: wrapper carries the RAW
    // display name, the card the slugified name (Races.test.jsx documents it).
    expect(screen.getByTestId('race2024-Dwarf').parentElement.id).toBe('Dwarf');
    expect(document.getElementById('dwarf')).toHaveClass('card');
  });

  it('resolves an index-less subrace via the name-slug fallback (the Dragonborn roster)', async () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e];

    render(racesElement('/rules/races?index=black-dragonborn'));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('black-dragonborn'));
    expect(screen.getByTestId('race5e-dragonborn')).toHaveAttribute('data-expand', 'true');
  });

  it('race-level ?index=dwarf still expands + scrolls under 5e', async () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e];

    render(racesElement('/rules/races?index=dwarf'));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('dwarf'));
    expect(document.querySelector('.card.active')?.id).toBe('dwarf');
    expect(fetchAndCache).not.toHaveBeenCalled();
  });

  it('race-level ?index=dwarf still expands + scrolls under 2024', async () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dwarf2024, dragonborn2024];

    render(racesElement('/rules/races?index=dwarf'));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('dwarf'));
    expect(document.querySelector('.card.active')?.id).toBe('dwarf');
  });

  it('?index=dragonborn resolves under BOTH versions — no false-positive sibling fetch under 2024', async () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e];
    const { unmount } = render(racesElement('/rules/races?index=dragonborn'));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('dragonborn'));

    // Leg 2: the real app remounts the subtree on a version change — mirror that.
    unmount();
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dwarf2024, dragonborn2024];
    render(racesElement('/rules/races?index=dragonborn'));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('dragonborn'));
    expect(screen.getByTestId('race2024-Dragonborn')).toHaveAttribute('data-expand', 'true');
    expect(fetchAndCache).not.toHaveBeenCalled();
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
  });

  it('an unresolvable ?index= stays a silent no-op — no expand, no scroll, no notice, no crash', async () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e];

    render(racesElement('/rules/races?index=zzqx-nope'));

    // Let the sibling lookup settle, then confirm total silence.
    await waitFor(() => expect(fetchAndCache).toHaveBeenCalled());
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    expect(screen.getByTestId('race5e-dwarf')).toHaveAttribute('data-expand', 'false');
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('a cross-version SUBRACE key renders the gated notice naming the subrace, not its parent', async () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dwarf2024, dragonborn2024]; // no Dark Elf under 2024
    fetchAndCache.mockImplementation((key) =>
      Promise.resolve(key === 'races'
        ? [{ index: 'dwarf', name: 'Dwarf', subraces: [{ index: 'dark-elf', name: 'Dark Elf' }] }]
        : []));

    render(racesElement('/rules/races?index=dark-elf'));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent('Dark Elf');
    expect(notice).toHaveTextContent('5e rules');
    expect(notice).toHaveTextContent('The app is set to 2024');
    expect(screen.getByTestId('version-gated-switch')).toHaveTextContent('Switch to 5e');
  });

  it('symmetrically: a 2024-only subrace under 5e gets 2024 wording via the name slug', async () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e]; // no Cloud Giant under 5e
    fetchAndCache.mockImplementation((key) =>
      Promise.resolve(key === 'races2024'
        ? [{ name: 'Goliath', subraces: [{ name: 'Cloud Giant' }] }]
        : []));

    render(racesElement('/rules/races?index=cloud-giant'));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent('Cloud Giant');
    expect(notice).toHaveTextContent('2024 rules');
    expect(fetchAndCache).toHaveBeenCalledWith('races2024', expect.stringContaining('data/2024/races.json'));
  });

  it('after switching to the sibling version, the parent race expands and the subrace is the scroll target', async () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dwarf2024, dragonborn2024];
    fetchAndCache.mockImplementation(() => Promise.resolve(
      [{ index: 'dwarf', name: 'Dwarf', subraces: [{ index: 'dark-elf', name: 'Dark Elf' }] }]));

    const { unmount } = render(racesElement('/rules/races?index=dark-elf'));
    await screen.findByTestId('version-gated-content-notice');
    // Drop any pre-switch calls so the post-switch assertion is discriminating.
    scrollIntoView.mockClear();

    // Simulate the post-switch state: version + version-scoped data swapped.
    useRuleVersionState.ruleVersion = '5e';
    useVersionedDataState.data = [
      { index: 'dwarf', name: 'Dwarf', subraces: [{ index: 'dark-elf', name: 'Dark Elf' }] },
      dragonborn5e,
    ];
    unmount();
    render(racesElement('/rules/races?index=dark-elf'));

    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('dark-elf'));
    expect(document.querySelector('.card.active')?.id).toBe('dwarf');
  });

  it('collapsing the parent of a subrace deep link clears the expansion (same toggle contract)', () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e];

    render(racesElement('/rules/races?index=hill-dwarf'));
    expect(screen.getByTestId('race5e-dwarf')).toHaveAttribute('data-expand', 'true');

    // Every card renders a Toggle button — the first card is the expanded Dwarf.
    fireEvent.click(screen.getAllByText('Toggle')[0]);

    expect(screen.getByTestId('race5e-dwarf')).toHaveAttribute('data-expand', 'false');
  });

  // Regression lock for the deleted vestigial seed write (2026-12-11 run-28
  // backlog item): the mount effect used to write {category:'All'} into the
  // versioned races-filter key (racesFilter / racesFilter2024) on every visit,
  // but NOTHING ever read it back — the lane has no filter UI and the RACES_FILTER
  // registration is deleted. The mount must now be storage-silent under BOTH
  // versions: any re-added write (setLocalStorageItem is the mocked seam above)
  // fails this lock.
  it('writes no storage on mount under either version — the vestigial races-filter seed is gone', () => {
    useVersionedDataState.data = [dwarf5e];
    const { unmount } = render(racesElement('/rules/races'));
    expect(setLocalStorageItem).not.toHaveBeenCalled();

    unmount();
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dwarf2024];
    render(racesElement('/rules/races'));
    expect(setLocalStorageItem).not.toHaveBeenCalled();
  });
});