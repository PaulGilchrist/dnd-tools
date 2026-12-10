import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useEffect } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Races from './Races';
import { scrollIntoView } from '../../data/utils';
import { getLocalStorageItem } from '../../utils/localStorage';

// Regression: bug-races-deeplink-case-version-sensitive — the ?index= param was compared
// against the RAW race.name (2024) / race.index (5e) with only whitespace normalisation, so
// (a) a lowercase param — the app-wide convention and the 2024 card's own DOM id case —
// silently failed under 2024, and (b) the title-case value the 2024 lane itself wrote to the
// URL (?index=Dragonborn) silently failed under 5e, including after a live version toggle.
// Fix mirrors Feats.jsx: both sides go through slugify/normaliseIndexParam.

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

// importOriginal + spread: Races.jsx now also renders useVersionGatedDeepLinkTarget,
// which imports getVersionedDataConfig from this module — a full replacement
// would leave that export undefined ("no export defined" crash).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

// The sibling-version lookup in useVersionGatedDeepLinkTarget goes through
// the shared data cache; default resolves to [] (target found in neither
// version) so the notice stays inert and these deep-link tests are unaffected.
vi.mock('../../data/dataServiceCore', () => ({
  fetchAndCache: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => useRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

// Spread ...actual and mock only FUNCTIONS (playbook: never mock constant modules with
// invented values) — LOCAL_STORAGE_KEYS and getVersionedStorageKey stay real.
vi.mock('../../utils/localStorage', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getLocalStorageItem: vi.fn(() => null),
    setLocalStorageItem: vi.fn(),
  };
});

// Mocked cards expose the `expand` prop so the test locks what the PAGE passes — the real
// cards' DOM ids (race.index / slugifyRaceName(name)) are covered by their own tests.
vi.mock('./RaceItem', () => ({
  default: vi.fn(({ race, expand, onExpand }) => (
    <div data-testid={`race5e-${race?.index}`} data-expand={expand ? 'true' : 'false'}>
      <span>{race?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

vi.mock('../2024/rules/races/RaceItem2024', () => ({
  default: vi.fn(({ race, expand, onExpand }) => (
    <div data-testid={`race2024-${race?.name}`} data-expand={expand ? 'true' : 'false'}>
      <span>{race?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

// Records every location.search the router lands on, so URL round-trip assertions read the
// actual param the page wrote (not the mock's internal state).
const recordedSearches = [];
const recordSearch = (search) => { recordedSearches.push(search); };

function SearchProbe() {
  const { search } = useLocation();
  useEffect(() => { recordSearch(search); }, [search]);
  return null;
}

describe('Races — deep-link case/version insensitivity', () => {
  const dragonborn5e = { index: 'dragonborn', name: 'Dragonborn' };
  const dragonborn2024 = { name: 'Dragonborn' };

  beforeEach(() => {
    vi.clearAllMocks();
    // vi.clearAllMocks keeps implementations; restore the default so a previous test's
    // mockImplementation cannot leak into this one.
    getLocalStorageItem.mockImplementation(() => null);
    useRuleVersionState.ruleVersion = '5e';
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    recordedSearches.length = 0;
  });

  // Fresh element per render: the real app REMOUNTS the routed subtree on a rule-version
  // change (App.jsx keys the ErrorBoundary catcher on ruleVersion), so cross-version tests
  // unmount + render fresh instead of rerendering the same tree.
  const racesElement = (path) => (
    <MemoryRouter initialEntries={[path]}>
      <Races />
      <SearchProbe />
    </MemoryRouter>
  );

  it('expands and scrolls to the 2024 card for a lowercase ?index= param', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [{ name: 'Aasimar' }];

    render(racesElement('/rules/races?index=aasimar'));

    expect(screen.getByTestId('race2024-Aasimar')).toHaveAttribute('data-expand', 'true');
    // The scroll target must be the slug — the case the real RaceItem2024 card id carries.
    expect(scrollIntoView).toHaveBeenCalledWith('aasimar');
  });

  it('resolves a title-case ?index= param under 2024 to the same slug', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [{ name: 'Aasimar' }];

    render(racesElement('/rules/races?index=Aasimar'));

    expect(screen.getByTestId('race2024-Aasimar')).toHaveAttribute('data-expand', 'true');
    expect(scrollIntoView).toHaveBeenCalledWith('aasimar');
  });

  it('expands the 5e card for a title-case ?index= param (the value the 2024 lane used to write)', () => {
    useVersionedDataState.data = [dragonborn5e];

    render(racesElement('/rules/races?index=Dragonborn'));

    expect(screen.getByTestId('race5e-dragonborn')).toHaveAttribute('data-expand', 'true');
    expect(scrollIntoView).toHaveBeenCalledWith('dragonborn');
  });

  it('writes the slug — not the raw display name — to ?index= when expanding under 2024', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dragonborn2024];

    render(racesElement('/rules/races'));
    fireEvent.click(screen.getByText('Toggle'));

    expect(recordedSearches[recordedSearches.length - 1]).toBe('?index=dragonborn');
    expect(scrollIntoView).toHaveBeenCalledWith('dragonborn');
  });

  it('keeps ?index=Dragonborn resolving under BOTH rule versions (post-toggle round-trip)', () => {
    // Leg 1: 5e (pre-fix this silently no-oped — 'dragonborn' !== 'Dragonborn').
    useVersionedDataState.data = [dragonborn5e];
    const { unmount } = render(racesElement('/rules/races?index=Dragonborn'));
    expect(screen.getByTestId('race5e-dragonborn')).toHaveAttribute('data-expand', 'true');

    // Leg 2: the real app remounts the subtree on a version change — mirror that.
    unmount();
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dragonborn2024];
    render(racesElement('/rules/races?index=Dragonborn'));
    expect(screen.getByTestId('race2024-Dragonborn')).toHaveAttribute('data-expand', 'true');
    expect(scrollIntoView).toHaveBeenLastCalledWith('dragonborn');
  });

  it('collapses and clears the param when toggling an expanded card closed', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dragonborn2024];

    render(racesElement('/rules/races?index=Dragonborn'));
    expect(screen.getByTestId('race2024-Dragonborn')).toHaveAttribute('data-expand', 'true');

    fireEvent.click(screen.getByText('Toggle'));

    expect(recordedSearches[recordedSearches.length - 1]).toBe('');
    expect(screen.getByTestId('race2024-Dragonborn')).toHaveAttribute('data-expand', 'false');
  });

  it('does not expand or scroll for a ?index= that matches no race', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [dragonborn2024];

    render(racesElement('/rules/races?index=nonexistent'));

    expect(screen.getByTestId('race2024-Dragonborn')).toHaveAttribute('data-expand', 'false');
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});