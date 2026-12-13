// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useEffect } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Races from './Races';
import { scrollIntoView } from '../../data/utils';

// Regression: bug-races-deeplink-case-version-sensitive — the ?index= param was compared
// against the RAW race.name (2024) / race.index (5e) with only whitespace normalisation, so
// (a) a lowercase param — the app-wide convention and the 2024 card's own DOM id case —
// silently failed under 2024, and (b) the title-case value the 2024 lane itself wrote to the
// URL (?index=Dragonborn) silently failed under 5e. Fix mirrors Feats.jsx: both sides go
// through slugify/normaliseIndexParam.

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

// importOriginal + spread: Races.jsx also renders useVersionGatedDeepLinkTarget, which
// imports getVersionedDataConfig from this module — a full replacement would leave that
// export undefined ("no export defined" crash).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

// The sibling-version lookup in useVersionGatedDeepLinkTarget goes through the shared data
// cache; default resolves to [] (target found in neither version) so the notice stays inert
// and these deep-link tests are unaffected. IO seam only — no invented values.
vi.mock('../../data/dataServiceCore', () => ({
  fetchAndCache: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => useRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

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
  beforeEach(() => {
    vi.clearAllMocks();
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

  // Both keying schemes must normalise the param: 5e races key on their index, 2024 races
  // on the slugified name — raw string equality made deep links case-sensitive in both
  // directions. (The unresolvable-param no-op and the version-swap remount are covered by
  // Races.subraceDeepLink.test.jsx / Races.test.jsx.)
  it.each([
    { label: 'lowercase param under 2024', version: '2024', param: 'aasimar', data: [{ name: 'Aasimar' }], testId: 'race2024-Aasimar', slug: 'aasimar' },
    { label: 'title-case param under 2024', version: '2024', param: 'Aasimar', data: [{ name: 'Aasimar' }], testId: 'race2024-Aasimar', slug: 'aasimar' },
    { label: 'title-case param under 5e — the value the 2024 lane used to write', version: '5e', param: 'Dragonborn', data: [{ index: 'dragonborn', name: 'Dragonborn' }], testId: 'race5e-dragonborn', slug: 'dragonborn' },
  ])('expands and scrolls to the card for a $label', ({ version, param, data, testId, slug }) => {
    useRuleVersionState.ruleVersion = version;
    useVersionedDataState.data = data;

    render(racesElement(`/rules/races?index=${param}`));

    expect(screen.getByTestId(testId)).toHaveAttribute('data-expand', 'true');
    // The scroll target must be the slug — the case the real card DOM id carries.
    expect(scrollIntoView).toHaveBeenCalledWith(slug);
  });

  it('toggle round-trip: expand writes the slug — not the raw display name — to ?index=, collapse clears it', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [{ name: 'Dragonborn' }];

    render(racesElement('/rules/races'));

    fireEvent.click(screen.getByText('Toggle'));
    expect(recordedSearches[recordedSearches.length - 1]).toBe('?index=dragonborn');
    expect(scrollIntoView).toHaveBeenCalledWith('dragonborn');
    expect(screen.getByTestId('race2024-Dragonborn')).toHaveAttribute('data-expand', 'true');

    fireEvent.click(screen.getByText('Toggle'));
    expect(recordedSearches[recordedSearches.length - 1]).toBe('');
    expect(screen.getByTestId('race2024-Dragonborn')).toHaveAttribute('data-expand', 'false');
  });
});
