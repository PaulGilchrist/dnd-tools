// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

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
  useRuleVersion: vi.fn(() => useRuleVersionState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

// Spread ...actual and mock only FUNCTIONS: LOCAL_STORAGE_KEYS, getVersionedStorageKey,
// and sanitizeFilter come from the real module so key assertions test the real derived
// strings (docs/test-setup-playbook.md: "Never mock constant modules with invented values").
vi.mock('../../utils/localStorage', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getLocalStorageItem: vi.fn(() => null),
    setLocalStorageItem: vi.fn(),
  };
});

vi.mock('../2024/feats/Feat2024', () => ({
  default: vi.fn(({ feat, expand, onExpand }) => (
    <div data-testid={`feat2024-${feat?.name}`}>
      <span>{feat?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

vi.mock('../2024/feats/Feat2024Filter', () => ({
  default: vi.fn(({ onFilterChange }) => (
    <div data-testid="feat2024-filter">
      <button
        onClick={() => onFilterChange({ name: 'Alert', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' })}
      >
        Change filter
      </button>
    </div>
  )),
}));

vi.mock('./Feat', () => ({
  default: vi.fn(({ feat, expand, onExpand }) => (
    // id + active class mirror the real Feat card contract: the card element
    // carries id={feat.index} and toggles .active with expand — the list
    // wrapper must not duplicate the id (id-uniqueness regression lock,
    // docs/test-setup-playbook.md).
    <div id={feat?.index} className={expand ? 'card active' : 'card'} data-testid={`feat-${feat?.index}`}>
      <span>{feat?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

import Feats from './Feats';
import { getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';
import { fetchAndCache } from '../../data/dataServiceCore';

// Sibling ownership — NOT re-tested here: fetch-failure error state
// (Feats.dataError.test.jsx), genuine-zero-match empty state + Reset
// (Feats.emptyState.test.jsx), corrupted-filter convergence and the
// write-through-on-change persistence lock (Feats.filterConvergence.test.jsx),
// filter-hidden deep-link notice + the POSITIVE ?index= deep-link expand for
// both versions with the REAL cards (Feats.hiddenDeepLink.test.jsx), the
// Feat card itself (Feat.test.jsx), and the VersionGatedContentNotice
// component (common/VersionGatedContentNotice.test.jsx).

describe('Feats', () => {
  const mockFeats5e = [
    { index: 'alert', name: 'Alert' },
    { index: 'great-weapon-master', name: 'Great Weapon Master' },
  ];

  const mockFeats2024 = [
    { name: 'Actor', type: 'General Feat' },
    { name: 'Alert', type: 'General Feat' },
  ];

  beforeEach(() => {
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    useRuleVersionState.ruleVersion = '5e';
    vi.clearAllMocks();
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('shows loading message when loading', () => {
    useVersionedDataState.loading = true;
    renderWithRouter(<Feats />);
    expect(screen.getByText('Loading feats...')).toBeInTheDocument();
  });

  it('renders all 5e feats — one card each, each index id exactly once (wrapper must not duplicate the card id)', () => {
    useVersionedDataState.data = mockFeats5e;
    renderWithRouter(<Feats />);
    expect(screen.getByTestId('feat-alert')).toBeInTheDocument();
    expect(screen.getByTestId('feat-great-weapon-master')).toBeInTheDocument();
    // Regression lock: the 5e list wrapper and the inner card used to share
    // id=<index> (duplicate nested DOM ids — invalid HTML; the same class
    // d83b305 cleaned in spells/monsters/equipment). Only the card carries
    // the id now, so each index must appear exactly once — re-adding a wrapper
    // id flips the count to 2 and fails.
    expect(document.querySelectorAll('#alert')).toHaveLength(1);
    expect(document.querySelectorAll('#great-weapon-master')).toHaveLength(1);
  });

  it('handles feat expansion in 5e mode — toggling a card drives the ?index= URL and expands it', () => {
    useVersionedDataState.data = mockFeats5e;
    renderWithRouter(<Feats />);
    const toggleButtons = screen.getAllByText('Toggle');
    fireEvent.click(toggleButtons[0]);
    // Cross-lane-safe expansion read (docs/test-setup-playbook.md): find the
    // expanded card via .card.active and read the id OFF it — never
    // getElementById(index) + classList, which the wrapper id used to shadow.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('alert');
  });

  it('renders the filter form and every 2024 feat via Feat2024', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;
    renderWithRouter(<Feats />);
    expect(screen.getByTestId('feat2024-filter')).toBeInTheDocument();
    expect(screen.getByTestId('feat2024-Actor')).toBeInTheDocument();
    expect(screen.getByTestId('feat2024-Alert')).toBeInTheDocument();
  });
});

// Regression: the feats filter UI is 2024-only in practice (5e has no feats in the rules),
// so the persisted filter key must be versioned via getVersionedStorageKey — the same
// pattern Spells.jsx (spellFilter -> spellFilter2024) uses (the races lane's old
// racesFilter key was vestigial and deleted 2026-12-11). Pre-fix the page persisted under the unversioned `featFilter` base
// key, colliding with any future 5e feats filter. Assertions use the REAL derived key
// strings (localStorage mock spreads ...actual) — no invented key values. The
// change-persistence VALUE lock lives in Feats.filterConvergence.test.jsx.
describe('Feats — versioned filter storage key', () => {
  const mockFeats2024 = [
    { name: 'Actor', type: 'General Feat' },
    { name: 'Alert', type: 'General Feat' },
  ];

  beforeEach(() => {
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    useRuleVersionState.ruleVersion = '5e';
    vi.clearAllMocks();
    // vi.clearAllMocks keeps implementations; restore the default so a
    // previous test's mockImplementation cannot leak into this one.
    getLocalStorageItem.mockImplementation(() => null);
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('reads the saved 2024 filter from featFilter2024, never the unversioned featFilter key', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'featFilter2024') {
        return { name: 'Actor', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };
      }
      return null;
    });

    renderWithRouter(<Feats />);

    expect(getLocalStorageItem).toHaveBeenCalledWith('featFilter2024');
    expect(getLocalStorageItem.mock.calls.map(([key]) => key)).not.toContain('featFilter');
  });

  it('seeds the default 2024 filter into featFilter2024 when nothing is saved', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;

    renderWithRouter(<Feats />);

    expect(setLocalStorageItem).toHaveBeenCalledWith('featFilter2024', {
      name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All',
    });
    expect(setLocalStorageItem.mock.calls.map(([key]) => key)).not.toContain('featFilter');
  });

  it('never touches localStorage in 5e mode (the feats filter UI is 2024-only)', () => {
    useVersionedDataState.data = [{ index: 'alert', name: 'Alert' }];

    renderWithRouter(<Feats />);

    expect(getLocalStorageItem).not.toHaveBeenCalled();
    expect(setLocalStorageItem).not.toHaveBeenCalled();
  });
});

// Regression: bug-feats-cross-version-deeplink-silent-noop — a ?index= target
// that exists only in the OTHER rule version's feats dataset (35 of the 71 2024
// feats and 6 of the 42 5e feats exist in only one version) rendered no card
// AND no notice: a silent no-op. Mirrors the Spells lane fix (de006d2): the
// lane renders VersionGatedContentNotice whose switch action goes through the
// RuleVersionContext setter (never a raw localStorage write).
describe('Feats — version-gated deep-link notice', () => {
  const mockFeats5e = [
    { index: 'alert', name: 'Alert' },
    { index: 'great-weapon-master', name: 'Great Weapon Master' },
  ];
  const boonOfFate = { index: 'boon-of-fate', name: 'Boon Of Fate', type: 'Epic Boon Feat' };
  const mobile = { index: 'mobile', name: 'Mobile' };

  // Fresh element per render: the real app REMOUNTS the routed subtree on a
  // rule-version change (App.jsx keys the ErrorBoundary catcher on ruleVersion),
  // so tests that swap versions must unmount + render fresh — a same-tree
  // rerender would carry the 5e filter state ({ name: '' }) into the 2024
  // filter predicate, whose missing `type` field filters out every card.
  const featsElement = (path) => (
    <MemoryRouter initialEntries={[path]}><Feats /></MemoryRouter>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    // vi.clearAllMocks keeps implementations; restore the defaults so a
    // previous test's mockImplementation cannot leak into this one.
    getLocalStorageItem.mockImplementation(() => null);
    useRuleVersionState.ruleVersion = '5e';
    useRuleVersionState.setRuleVersion = vi.fn();
    useVersionedDataState.loading = false;
    fetchAndCache.mockImplementation(() => Promise.resolve([]));
  });

  // Both directions of the cross-version gap, one parameterized lock:
  // the notice names the target, the version that HAS it, and offers the
  // matching switch action; the target card itself never renders.
  it.each([
    {
      case: 'a 2024-only feat under 5e',
      ruleVersion: '5e',
      data: mockFeats5e, // 5e dataset — no boon-of-fate
      fetchImpl: (key) => Promise.resolve(key === 'feats2024' ? [boonOfFate] : []),
      target: 'boon-of-fate',
      targetName: 'Boon Of Fate',
      contentVersion: '2024',
      cardTestId: 'feat-boon-of-fate', // 5e card key space
    },
    {
      case: 'a 5e-only feat under 2024',
      ruleVersion: '2024',
      data: [boonOfFate], // 2024 dataset — no mobile
      fetchImpl: (key) => Promise.resolve(key === 'feats' ? [mobile] : []),
      target: 'mobile',
      targetName: 'Mobile',
      contentVersion: '5e',
      cardTestId: 'feat2024-Mobile', // 2024 card key space
    },
  ])('renders a version-aware notice for $case', async ({ ruleVersion, data, fetchImpl, target, targetName, contentVersion, cardTestId }) => {
    useRuleVersionState.ruleVersion = ruleVersion;
    useVersionedDataState.data = data;
    fetchAndCache.mockImplementation(fetchImpl);

    render(featsElement(`/rules/feats?index=${target}`));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent(targetName);
    expect(notice).toHaveTextContent(`${contentVersion} rules`);
    expect(notice).toHaveTextContent(`The app is set to ${ruleVersion}`);
    expect(screen.queryByTestId(cardTestId)).not.toBeInTheDocument();
    expect(screen.getByTestId('version-gated-switch')).toHaveTextContent(`Switch to ${contentVersion}`);
  });

  it('switch action goes through the context setter — never a raw localStorage write', async () => {
    useVersionedDataState.data = mockFeats5e;
    fetchAndCache.mockImplementation(() => Promise.resolve([boonOfFate]));

    render(featsElement('/rules/feats?index=boon-of-fate'));
    await screen.findByTestId('version-gated-content-notice');

    fireEvent.click(screen.getByTestId('version-gated-switch'));

    expect(useRuleVersionState.setRuleVersion).toHaveBeenCalledWith('2024');
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'ruleVersion')).toBe(true);
  });

  it('renders no notice when the target is present in the ACTIVE dataset — the card renders', () => {
    // False-positive lock: a target the hook resolves in the active items
    // must never read as version-gated, even when the sibling cache also
    // holds it (present-in-active wins, no sibling fetch needed).
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [boonOfFate];
    fetchAndCache.mockImplementation(() => Promise.resolve([boonOfFate]));

    render(featsElement('/rules/feats?index=boon-of-fate'));

    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    expect(screen.getByTestId('feat2024-Boon Of Fate')).toBeInTheDocument();
  });

  it('renders no notice when the target is absent from BOTH versions', async () => {
    useVersionedDataState.data = mockFeats5e;
    fetchAndCache.mockImplementation(() => Promise.resolve([boonOfFate]));

    render(featsElement('/rules/feats?index=nonexistent'));

    // Let the sibling lookup settle before asserting silence.
    await waitFor(() => expect(fetchAndCache).toHaveBeenCalled());
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
  });
});

// Regression: the 2024 branch rendered NO page heading at all — the .page-header
// + <h1> was gated behind {!is2024 && ...}, so document.querySelectorAll('h1')
// was EMPTY under 2024. One h1 per page is the established standard (every
// other reference page; WeaponMastery2024 `c0eda68` + Backgrounds2024/
// Maneuvers2024). The heading is now hoisted above the version branches: both
// versions render the identical .page-header, exactly one h1, never two.
describe('Feats — page heading (one h1 per page)', () => {
  const mockFeats5e = [
    { index: 'alert', name: 'Alert' },
    { index: 'great-weapon-master', name: 'Great Weapon Master' },
  ];
  const mockFeats2024 = [
    { name: 'Actor', type: 'General Feat' },
    { name: 'Alert', type: 'General Feat' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    // vi.clearAllMocks keeps implementations; restore the defaults so a
    // previous test's mockImplementation cannot leak into this one.
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
    useRuleVersionState.ruleVersion = '5e';
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('renders exactly one h1 inside .page-header under 2024, above the filter and the list', () => {
    useRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = mockFeats2024;

    renderWithRouter(<Feats />);

    const headings = document.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    const heading = headings[0];
    expect(heading).toHaveTextContent('Feats');
    // Same heading pattern as the 5e branch and WeaponMastery2024:
    // h1.card-title inside .page-header.
    expect(heading).toHaveClass('card-title');
    const pageHeader = heading.closest('.page-header');
    expect(pageHeader).not.toBeNull();

    // Document-order lock (jsdom has no geometry — WeaponMastery2024.test.jsx
    // pattern): the header precedes the filter form and the feat cards.
    const filter = screen.getByTestId('feat2024-filter');
    expect(pageHeader.compareDocumentPosition(filter)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const firstCard = screen.getByTestId('feat2024-Actor');
    expect(pageHeader.compareDocumentPosition(firstCard)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renders exactly one h1 under 5e — the hoist must not duplicate the heading', () => {
    useVersionedDataState.data = mockFeats5e;

    renderWithRouter(<Feats />);

    const headings = document.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Feats');
    expect(headings[0].closest('.page-header')).not.toBeNull();
  });
});