// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Races from './Races';
import { fetchAndCache } from '../../data/dataServiceCore';
import { scrollIntoView } from '../../data/utils';
import { setLocalStorageItem } from '../../utils/localStorage';

// Integration home for SUBRACE deep-link behavior: `?index=hill-dwarf` used to be a
// silent no-op — the subrace elements carried no ids and the lane only matched
// race-level keys. These tests lock the page-level wiring the sibling files delegate
// here (see Subraces.test.jsx / RaceComponents2024.test.jsx): subrace resolution +
// expansion under both versions, document id-uniqueness, and the subrace-tier gated
// notice. Race-level deep links, the toggle contract, and race-tier notices live in
// Races.test.jsx / Races.deepLink.test.jsx / useVersionGatedDeepLinkTarget.test.js
// and are NOT duplicated here.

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
// the constant modules. LOCAL_STORAGE_KEYS and getVersionedStorageKey stay REAL,
// so the mount-seed regression lock below records any re-added write under its
// actual key string.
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
  // rule-version change (App.jsx keys the ErrorBoundary catcher on ruleVersion).
  const racesElement = (path) => (
    <MemoryRouter initialEntries={[path]}><Races /></MemoryRouter>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    useRuleVersionState.ruleVersion = '5e';
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    // clearAllMocks does NOT drop implementations — restore the inert default so
    // a cross-version test's override never leaks into the next test.
    fetchAndCache.mockImplementation(() => Promise.resolve([]));
  });

  it.each([
    { label: '5e index-keyed subrace', version: '5e', data: [dwarf5e, dragonborn5e], param: 'hill-dwarf', parent: 'dwarf' },
    { label: '2024 name-keyed subrace', version: '2024', data: [dwarf2024, dragonborn2024], param: 'hill-dwarf', parent: 'dwarf' },
    { label: '5e index-less subrace via the name-slug fallback (the Dragonborn roster)', version: '5e', data: [dwarf5e, dragonborn5e], param: 'black-dragonborn', parent: 'dragonborn' },
  ])('in-version $label: the PARENT race expands and the subrace element is the scroll target', async ({ version, data, param, parent }) => {
    useRuleVersionState.ruleVersion = version;
    useVersionedDataState.data = data;

    render(racesElement(`/rules/races?index=${param}`));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith(param));
    // The addressed subrace element actually rendered (inside the expanded parent),
    // and it — not the parent race — is the scroll target.
    expect(document.getElementById(param)).not.toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalledWith(parent);
    // Cross-lane-safe expansion read: .card.active carries the PARENT race id.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe(parent);
    // In-version target (subrace tier): no sibling fetch, no gated notice.
    expect(fetchAndCache).not.toHaveBeenCalled();
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
  });

  it('5e: subrace ids render exactly once alongside the parent race id', () => {
    useVersionedDataState.data = [dwarf5e, dragonborn5e];

    render(racesElement('/rules/races?index=hill-dwarf'));

    // The 5e wrapper carries no id (d83b305 cleanup) — #dwarf is the card alone;
    // the expanded subrace ids must not collide with it or with each other.
    expect(document.querySelectorAll('#dwarf')).toHaveLength(1);
    expect(document.querySelectorAll('#hill-dwarf')).toHaveLength(1);
    expect(document.querySelectorAll('#mountain-dwarf')).toHaveLength(1);
  });

  it('2024: subrace ids stay unique against the raw-name wrapper and slug card ids', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dwarf2024, dragonborn2024];

    render(racesElement('/rules/races?index=hill-dwarf'));

    expect(document.querySelectorAll('#hill-dwarf')).toHaveLength(1);
    expect(document.querySelectorAll('#mountain-dwarf')).toHaveLength(1);
    // The pre-existing wrapper/card split is intact: wrapper carries the RAW
    // display name, the card the slugified name (Races.test.jsx documents it) —
    // different strings, so no id duplication.
    expect(screen.getByTestId('race2024-Dwarf').parentElement.id).toBe('Dwarf');
    expect(document.getElementById('dwarf')).not.toBeNull();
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

  it.each([
    {
      label: 'a 5e-only subrace under 2024',
      version: '2024',
      data: [dwarf2024, dragonborn2024], // no Dark Elf under 2024
      param: 'dark-elf',
      fetchKey: 'races',
      pathFrag: 'data/races.json',
      sibling: [{ index: 'dwarf', name: 'Dwarf', subraces: [{ index: 'dark-elf', name: 'Dark Elf' }] }],
      subrace: 'Dark Elf',
      parent: 'Dwarf',
      contentVersion: '5e',
    },
    {
      label: 'a 2024-only subrace under 5e via the name slug',
      version: '5e',
      data: [dwarf5e, dragonborn5e], // no Cloud Giant under 5e
      param: 'cloud-giant',
      fetchKey: 'races2024',
      pathFrag: 'data/2024/races.json',
      sibling: [{ name: 'Goliath', subraces: [{ name: 'Cloud Giant' }] }],
      subrace: 'Cloud Giant',
      parent: 'Goliath',
      contentVersion: '2024',
    },
  ])('cross-version $label: the gated notice names the SUBRACE, not its parent', async ({
    version, data, param, fetchKey, pathFrag, sibling, subrace, parent, contentVersion,
  }) => {
    useRuleVersionState.ruleVersion = version;
    useVersionedDataState.data = data;
    fetchAndCache.mockImplementation((key) =>
      Promise.resolve(key === fetchKey ? sibling : []));

    render(racesElement(`/rules/races?index=${param}`));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent(subrace);
    expect(notice).not.toHaveTextContent(parent);
    expect(notice).toHaveTextContent(`${contentVersion} rules`);
    expect(notice).toHaveTextContent('The app is set to');
    expect(screen.getByTestId('version-gated-switch')).toHaveTextContent(`Switch to ${contentVersion}`);
    expect(fetchAndCache).toHaveBeenCalledWith(fetchKey, expect.stringContaining(pathFrag));
  });

  // Regression lock for the deleted vestigial seed write (2026-12-11 run-28
  // backlog item): the mount effect used to write {category:'All'} into the
  // versioned races-filter key (racesFilter / racesFilter2024) on every visit,
  // but NOTHING ever read it back — the lane has no filter UI. The mount must
  // now be storage-silent under BOTH versions: any re-added write
  // (setLocalStorageItem is the mocked seam above) fails this lock.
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