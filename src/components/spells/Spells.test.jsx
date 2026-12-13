// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useSearchParams, useLocation } from 'react-router-dom';
import Spells from './Spells';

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

vi.mock('./Spell', () => ({
  default: vi.fn(({ spell }) => (
    // id mirrors the real SpellCard card contract: the card element carries
    // id={index} (the list wrapper must not duplicate it)
    <div id={spell?.index} data-testid={`spell-${spell?.index}`}>
      <span>{spell?.name}</span>
      <span>Known: {String(spell?.known)}</span>
      <span>Prepared: {String(spell?.prepared)}</span>
      <span>Bookmarked: {String(spell?.bookmarked)}</span>
    </div>
  )),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
  // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
  // through so hand-mirrored copies can't go stale; only the storage
  // functions are replaced with vi.fn instances the tests drive.
  const actual = await importOriginal();
  const mockGetLocalStorageItem = vi.fn(() => null);
  return {
    ...actual,
    getLocalStorageItem: mockGetLocalStorageItem,
    // Delegates to the SAME mocked getLocalStorageItem so the tests'
    // mockImplementation overrides flow through — playbook recipe.
    // Mirrors the real implementation: array passthrough, wrong-type -> []
    getLocalStorageList: vi.fn((key) => {
      const value = mockGetLocalStorageItem(key);
      return Array.isArray(value) ? value : [];
    }),
    setLocalStorageItem: vi.fn(),
  };
});

import { getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';
import { scrollIntoView } from '../../data/utils';
import { fetchAndCache } from '../../data/dataServiceCore';

const mockSpells = [
  { index: 'fire-bolt', name: 'Fire Bolt', level: 0, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false },
  { index: 'acid-splash', name: 'Acid Splash', level: 0, school: 'Conjuration', classes: [], casting_time: '1 action', ritual: false },
];

// Fresh element per render/rerender: rerendering with the SAME element
// reference makes React bail out of re-rendering the subtree, so the mocked
// useRuleVersion change would never be picked up.
const spellsElement = () => (<MemoryRouter><Spells /></MemoryRouter>);

// Plain deep-link render: the lane under a MemoryRouter seeded with a query.
const urlElement = (query) => (
  <MemoryRouter initialEntries={[`/spells?${query}`]}><Spells /></MemoryRouter>
);

// URL probe: renders the live search params under MemoryRouter (the router's
// location is the only URL authority there — MonsterLore.urlSync.test.jsx
// pattern). Entries join as key=value pairs so tests can assert the exact
// surviving param set after a setSearchParams rewrite.
function UrlParamsProbe() {
  const [searchParams] = useSearchParams();
  return (
    <div data-testid="url-params">
      {[...searchParams.entries()].map(([key, value]) => `${key}=${value}`).join('&')}
    </div>
  );
}

// Regression: bug-version-toggle-spells-state-bleed — toggling the rule
// version while on /spells must swap the visible filter/known/prepared/
// bookmarked state to the newly-active version's persisted lists, and the
// save-filter effect must never write the previous version's filter into
// the newly-active version's key (demonstrated data loss + filter clobber).
describe('Spells — rule version toggle state reload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('reloads the saved filter from the newly-active version key when the rule version toggles', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter2024') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'fire', status: 'All' };
      }
      if (key === 'spellFilter') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'acid', status: 'All' };
      }
      return null;
    });
    mockRuleVersionState.ruleVersion = '2024';

    const { rerender } = render(spellsElement());
    expect(screen.getByLabelText('Name')).toHaveValue('fire');

    mockRuleVersionState.ruleVersion = '5e';
    rerender(spellsElement());
    expect(screen.getByLabelText('Name')).toHaveValue('acid');
  });

  // Both toggle directions in one parameterized case: the newly-active
  // version's key must receive ITS OWN saved filter, never the previous
  // version's (the demonstrated clobber).
  it.each([
    {
      from: '2024', to: '5e',
      fromKey: 'spellFilter2024', toKey: 'spellFilter',
      fromFilter: { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'fire', status: 'All' },
      toFilterName: 'acid',
    },
    {
      from: '5e', to: '2024',
      fromKey: 'spellFilter', toKey: 'spellFilter2024',
      fromFilter: { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'mage armor', status: 'All' },
      toFilterName: 'shield',
    },
  ])('never persists the previous version filter into the $to key when toggling $from -> $to',
    ({ from, to, fromKey, toKey, fromFilter, toFilterName }) => {
      getLocalStorageItem.mockImplementation((key) => {
        if (key === fromKey) return fromFilter;
        if (key === toKey) return { ...fromFilter, name: toFilterName };
        return null;
      });
      mockRuleVersionState.ruleVersion = from;

      const { rerender } = render(spellsElement());

      setLocalStorageItem.mockClear(); // drop the mount-time seed write
      mockRuleVersionState.ruleVersion = to;
      rerender(spellsElement());

      const writesTo = setLocalStorageItem.mock.calls.filter(([key]) => key === toKey);
      expect(writesTo.length).toBeGreaterThan(0);
      for (const [, value] of writesTo) {
        expect(value).not.toEqual(fromFilter);
        expect(value.name).toBe(toFilterName);
      }
    });

  it('swaps known/prepared/bookmarked state to the newly-active version lists on toggle', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellsKnown2024') return ['fire-bolt'];
      if (key === 'spellsPrepared2024') return ['fire-bolt'];
      if (key === 'spellsBookmarked2024') return ['acid-splash'];
      return null; // 5e keys empty
    });
    mockRuleVersionState.ruleVersion = '2024';

    const { rerender } = render(spellsElement());
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Known: true');
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Prepared: true');
    expect(screen.getByTestId('spell-acid-splash')).toHaveTextContent('Bookmarked: true');

    // Toggle to 5e: the 2024 lists must NOT bleed into the 5e view
    mockRuleVersionState.ruleVersion = '5e';
    rerender(spellsElement());
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Known: false');
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Prepared: false');
    expect(screen.getByTestId('spell-acid-splash')).toHaveTextContent('Bookmarked: false');

    // Toggle back to 2024: the stored 2024 lists reload intact (UI matches
    // storage — before the fix Fire Bolt showed Unknown while spellsKnown2024
    // still held ["fire-bolt"], and a later edit destroyed the stored list).
    mockRuleVersionState.ruleVersion = '2024';
    rerender(spellsElement());
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Known: true');
    expect(screen.getByTestId('spell-fire-bolt')).toHaveTextContent('Prepared: true');
    expect(screen.getByTestId('spell-acid-splash')).toHaveTextContent('Bookmarked: true');
  });
});

// Regression: deep links ignored active filters — a persisted filter that
// excluded the ?index= target made the deep link a silent no-op. The lane
// must now render a notice with a user-initiated reveal action.
describe('Spells — deep-link hidden by filters notice', () => {
  const wallOfFire = { index: 'wall-of-fire', name: 'Wall of Fire', level: 4, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false };

  const nameFilter = (name) => ({ castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name, status: 'All' });

  const spellsWithTarget = (path = '/spells?index=wall-of-fire') => (
    <MemoryRouter initialEntries={[path]}><Spells /></MemoryRouter>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    useVersionedDataState.data = [...mockSpells, wallOfFire];
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('shows a notice when a persisted filter excludes the ?index= target', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return nameFilter('acid');
      return null;
    });

    render(spellsWithTarget());
    const notice = screen.getByTestId('deep-link-hidden-notice');
    expect(notice).toHaveTextContent('Wall of Fire');
    // The target is NOT rendered while hidden — the notice replaces the
    // former silent no-op
    expect(screen.queryByTestId('spell-wall-of-fire')).not.toBeInTheDocument();
  });

  it('renders no notice when the target passes the active filter', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return nameFilter('wall');
      return null;
    });

    render(spellsWithTarget());
    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
    expect(screen.getByTestId('spell-wall-of-fire')).toBeInTheDocument();
  });

  it('renders no notice when the target index is absent or unknown', () => {
    getLocalStorageItem.mockImplementation(() => null);

    render(spellsWithTarget('/spells?index=nonexistent'));
    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();

    render(spellsWithTarget('/spells'));
    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
  });

  it('reveal resets the filter, scrolls to the target, and persists the reset (user-initiated)', async () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return nameFilter('acid');
      return null;
    });

    render(spellsWithTarget());
    expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();

    // The mount-time deep-link scroll effect also fires for a hidden target
    // (a harmless no-op — the element does not exist). Let it land, then
    // clear so the post-reveal assertion isolates the reveal-triggered scroll.
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    scrollIntoView.mockClear();

    fireEvent.click(screen.getByTestId('deep-link-reveal'));

    // Notice gone: the target now passes the reset filter and renders
    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
    expect(screen.getByTestId('spell-wall-of-fire')).toBeInTheDocument();
    // Scrolled via the shared util
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('wall-of-fire'));
    // The user-initiated reset is what gets persisted — filters were NOT
    // silently rewritten on load
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', expect.objectContaining({ name: '' }));
  });

  it('suppresses the empty state while the notice shows — the zero-match filter also hides the target', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return nameFilter('zzqx'); // hides wall-of-fire AND matches nothing
      return null;
    });

    render(spellsWithTarget());

    // Exactly one reset affordance: the notice's Reveal. Pre-fix, EmptyFilterState
    // rendered alongside it — two competing resets for the same situation.
    expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
    expect(screen.queryByText('No spells match your filters')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
  });
});

// Regression: cross-version deep links were a silent no-op — a target that
// exists only in the OTHER rule version's dataset (e.g. a 2024-only spell
// under 5e) rendered no card AND no notice. The filter-reset DeepLinkHidden
// Notice must NOT fire for these (its Reveal cannot uncover a version-gated
// target); the lane renders a version-aware notice whose switch action goes
// through the RuleVersionContext setter (never a raw localStorage write).
// Detection itself (2024-only / 5e-only / absent-from-both) is locked in
// useVersionGatedDeepLinkTarget.test.js — these tests lock the LANE's
// notice, wording, and switch-action contract.
describe('Spells — version-gated deep-link notice', () => {
  const arcaneVigor = { index: 'arcane-vigor', name: 'Arcane Vigor', level: 3, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false };
  const acidArrow = { index: 'acid-arrow', name: 'Acid Arrow', level: 2, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false };

  const spellsWithTarget = (path) => (
    <MemoryRouter initialEntries={[path]}><Spells /></MemoryRouter>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    mockRuleVersionState.ruleVersion = '5e';
    mockRuleVersionState.setRuleVersion = vi.fn();
    useVersionedDataState.loading = false;
    fetchAndCache.mockImplementation(() => Promise.resolve([]));
  });

  it('renders a version-aware notice (not the filter-reset notice) for a 2024-only spell under 5e', async () => {
    useVersionedDataState.data = mockSpells; // 5e dataset — no arcane-vigor
    fetchAndCache.mockImplementation((key) =>
      Promise.resolve(key === 'spells2024' ? [arcaneVigor] : []));

    render(spellsWithTarget('/spells?index=arcane-vigor'));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent('Arcane Vigor');
    expect(notice).toHaveTextContent('2024 rules');
    expect(notice).not.toHaveTextContent('hidden by your current filters');
    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
    expect(screen.queryByTestId('spell-arcane-vigor')).not.toBeInTheDocument();
    expect(screen.getByTestId('version-gated-switch')).toHaveTextContent('Switch to 2024');
  });

  it('switch action goes through the context setter — never a raw localStorage write', async () => {
    useVersionedDataState.data = mockSpells;
    fetchAndCache.mockImplementation(() => Promise.resolve([arcaneVigor]));

    render(spellsWithTarget('/spells?index=arcane-vigor'));
    await screen.findByTestId('version-gated-content-notice');

    fireEvent.click(screen.getByTestId('version-gated-switch'));

    expect(mockRuleVersionState.setRuleVersion).toHaveBeenCalledWith('2024');
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'ruleVersion')).toBe(true);
  });

  it('after the version swaps, the notice is gone and the target card renders', async () => {
    useVersionedDataState.data = mockSpells;
    fetchAndCache.mockImplementation(() => Promise.resolve([arcaneVigor]));

    const { rerender } = render(spellsWithTarget('/spells?index=arcane-vigor'));
    await screen.findByTestId('version-gated-content-notice');

    // Simulate the post-switch state: version + version-scoped data swapped.
    // The mutable mock state is re-read on a FRESH element (rerender with the
    // same element reference would bail out of the subtree re-render).
    mockRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [arcaneVigor];
    rerender(spellsElement());

    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    expect(screen.getByTestId('spell-arcane-vigor')).toBeInTheDocument();
  });

  it('symmetrically: a 5e-only spell under 2024 gets 5e wording and a switch-to-5e action', async () => {
    mockRuleVersionState.ruleVersion = '2024';
    useVersionedDataState.data = [arcaneVigor]; // 2024 dataset — no acid-arrow
    fetchAndCache.mockImplementation((key) =>
      Promise.resolve(key === 'spells' ? [acidArrow] : []));

    render(spellsWithTarget('/spells?index=acid-arrow'));

    const notice = await screen.findByTestId('version-gated-content-notice');
    expect(notice).toHaveTextContent('Acid Arrow');
    expect(notice).toHaveTextContent('5e rules');
    expect(screen.getByTestId('version-gated-switch')).toHaveTextContent('Switch to 5e');
    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
  });
});

// Copy-link UI contract through the lane: the spells lane renders the shared
// FilterShareRow (whose component contract — copied URL, manual-copy fallback
// on a rejected write, no-print — is locked in FilterShareRow.test.jsx) and
// the status state machine lives in useCopyLink (locked in
// useCopyLink.test.js, including the denied-retry "never both statuses"
// regression at the state level). What remains HERE is the lane-level wiring
// and the fallback lifecycle the hook tests cannot see.
describe('Spells — copy link feedback', () => {
  const writeText = vi.fn();
  const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  const setClipboard = (value) => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
    writeText.mockReset();
    setClipboard({ writeText });
  });

  afterEach(() => {
    // Restore the ambient jsdom clipboard value so tests stay independent
    if (clipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
    } else {
      delete navigator.clipboard;
    }
  });

  it('shows "Link copied" when the clipboard write resolves', async () => {
    writeText.mockResolvedValue(undefined);

    render(spellsElement());
    fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('Link copied');
    expect(screen.queryByLabelText('Link to copy manually')).not.toBeInTheDocument();
  });

  it('shows the manual-copy fallback when the Clipboard API is unavailable and clears it on a later success', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setClipboard(undefined); // non-secure context / old browser — the write throws into the handler's catch

    render(spellsElement());
    fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

    expect(await screen.findByText(/Couldn't copy the link/)).toHaveAttribute('role', 'status');
    const input = screen.getByLabelText('Link to copy manually');
    expect(input).toHaveAttribute('readonly');
    expect(input.value).not.toBe('');

    // Recovery: a working clipboard on a later attempt clears the fallback —
    // the stale manual-copy UI never lingers over the success status.
    writeText.mockResolvedValue(undefined);
    setClipboard({ writeText });
    fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    expect(screen.queryByLabelText('Link to copy manually')).not.toBeInTheDocument();
    warn.mockRestore();
  });
});

// Regression: the list wrapper and the inner card used to share id=<index>
// (duplicate nested DOM ids — invalid HTML). Only the card carries the id
// now, so each rendered index must appear exactly once in the DOM.
describe('Spells — DOM id uniqueness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('renders each spell index exactly once as a DOM id (card carries it; wrapper must not duplicate)', () => {
    const { container } = render(spellsElement());
    expect(container.querySelectorAll('#fire-bolt')).toHaveLength(1);
    expect(container.querySelectorAll('#acid-splash')).toHaveLength(1);
  });
});

// Regression (2026-12-10): a wrong-typed persisted filter (hand-edited or
// foreign-app write on the shared origin, e.g. `name: 123`) passed through
// sanitizeFilter unchecked — `filter.name.toLowerCase()` in filterSpells threw
// a TypeError into the ErrorBoundary, stickily ("Try again" reloaded the same
// corrupt value). The real sanitizeFilter now repairs wrong-typed fields to
// type-appropriate defaults at load, and the mount-time save rewrites the
// cleaned filter so the corrupt value does not survive to the next load.
describe('Spells — corrupt wrong-typed persisted filter', () => {
  const corruptFilter2024 = { castingTime: 'All', class: 'All', levelMin: 'abc', levelMax: {}, name: 123, status: 'All' };

  beforeEach(() => {
    vi.clearAllMocks();
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '2024';
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter2024') return corruptFilter2024;
      return null;
    });
  });

  it('repairs the wrong-typed fields, renders the lane, and persists the repair on mount', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(spellsElement());

    // The repaired filter (name '', levelMin 0, levelMax 9) matches everything:
    // both spells render, and the Name input shows the default ''.
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('');
    // The repair is discoverable — one warn naming the repaired keys.
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('name'));
    // The mount-time save rewrites the CLEANED filter — the corrupt value
    // does not survive to the next load.
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter2024',
      expect.objectContaining({ name: '', levelMin: 0, levelMax: 9 })
    );
    warn.mockRestore();
  });
});

// Empty-state parity (2026-12-10 backlog): spells adopted the shared
// EmptyFilterState component used by monsters/magic-items/equipment — the
// lane-level contract: the wording renders verbatim through the lane AND
// Reset restores + re-renders + persists the defaults. (The component
// contract itself — role=status, onReset wiring, no-print — is locked in
// EmptyFilterState.test.jsx.)
describe('Spells — genuine-zero-match empty state', () => {
  const zeroMatchFilter = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'zzz-no-match', status: 'All' };

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return zeroMatchFilter;
      return null;
    });
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('renders the shared empty state with the verbatim wording; Reset restores, re-renders, and persists the defaults', () => {
    render(spellsElement());

    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    expect(screen.getByText('Try broadening your search or resetting the filters.')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
    // Suppression is notice-conditional: with no deep-link target the empty
    // state shows and NO hidden-notice appears (the notice-shaped twin is
    // locked in the deep-link suite above).
    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();

    setLocalStorageItem.mockClear(); // drop the mount-time seed write
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    // Reset restores the defaults — including the bookmarked field added by
    // the 2026-12-11 bookmark-filter parity work (the full DEFAULT_SPELL_FILTER
    // shape is locked verbatim in the Reset-URL suite below).
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', expect.objectContaining({
      name: '', bookmarked: 'All',
    }));
  });
});

// Reset-path URL cleanup (2026-12-11 QA — a reload reverted a deep-link-loaded
// reset): Reset restored the filter state AND localStorage, but the query
// stayed in the address bar — and the URL takes precedence over localStorage
// on load, so reloading the deep link re-applied the old params and undid the
// reset. Reset — and the hidden-notice Reveal, the same filter-reset action —
// now strips EXACTLY the FILTER_PARAM_KEYS params via stripFilterParams;
// ?index= (an expansion param, not a filter) survives. The hasFilterParams
// guard keeps a typed-filter Reset off the history stack entirely.
describe('Spells — Reset clears the URL filter params', () => {
  // The full deep-link query from the QA scenario.
  const deepLinkQuery = 'name=zzqx&class=All&levelMin=0&levelMax=9&castingTime=All&status=All&bookmarked=true';
  const filterParamKeys = ['name', 'class', 'levelMin', 'levelMax', 'castingTime', 'status', 'bookmarked'];

  const probedUrlElement = (query) => (
    <MemoryRouter initialEntries={[`/spells?${query}`]}>
      <Spells />
      <UrlParamsProbe />
    </MemoryRouter>
  );

  const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('Reset strips EVERY filter param and preserves the ?index= param', () => {
    // Dead index + zero-match name filter => EmptyFilterState WITH the dead
    // ?index= still in the URL — the live-UI shape where Reset and ?index=
    // coexist (a filter-HIDDEN target gets the DeepLinkHiddenNotice instead,
    // which suppresses the empty state).
    render(probedUrlElement(`${deepLinkQuery}&index=zzqx-nonexistent`));

    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

    // Defaults restored ...
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    // ... every FILTER_PARAM_KEYS entry gone from the router location ...
    filterParamKeys.forEach((key) => {
      expect(urlParams().get(key)).toBeNull();
    });
    // ... and the expansion param SURVIVES the reset (selective removal,
    // never a blanket setSearchParams({})).
    expect(urlParams().get('index')).toBe('zzqx-nonexistent');
    // The reset still persists the defaults verbatim (the DEFAULT_SPELL_FILTER
    // contract, including the bookmarked parity field).
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', {
      castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked: 'All',
    });
  });

  it('persists the defaults under the 2024 key too — the reset is version-agnostic', () => {
    mockRuleVersionState.ruleVersion = '2024';

    render(probedUrlElement(deepLinkQuery));
    setLocalStorageItem.mockClear(); // drop the mount-time seed write

    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter2024', {
      castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked: 'All',
    });
    expect(urlParams().toString()).toBe('');
  });

  it('Reveal strips the URL filter params too — the reveal survives a reload (?index= preserved)', () => {
    // The URL carries the filter params that hide the target — the live
    // deep-link shape behind the notice. The reload-revert applies to Reveal
    // exactly as it did to Reset, so the params must go with it.
    render(
      <MemoryRouter initialEntries={['/spells?index=fire-bolt&name=zzqx']}>
        <Spells />
        <UrlParamsProbe />
      </MemoryRouter>
    );

    expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('deep-link-reveal'));

    // Target revealed under the reset filter ...
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    // ... the hiding filter param is gone ...
    expect(urlParams().get('name')).toBeNull();
    // ... and the expansion param survives (the revealed card stays targeted).
    expect(urlParams().get('index')).toBe('fire-bolt');
  });

  it('leaves a clean URL untouched on a typed-filter Reset (no history churn)', () => {
    // The common path: filter typed into the UI (address bar stays clean).
    // The hasFilterParams guard must gate the URL write — an ungated Reset
    // would push a duplicate history entry the user has to Back through.
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'zzqx', status: 'All' };
      }
      return null;
    });

    // A location-key probe: React Router mints a fresh location.key on every
    // navigation write, so a key that changes across the Reset click is a
    // direct read of "the lane pushed a history entry" — the churn the
    // hasFilterParams guard prevents on a clean URL.
    function KeyedUrlParamsProbe() {
      const location = useLocation();
      const [searchParams] = useSearchParams();
      return (
        <div data-testid="keyed-params" data-location-key={location.key}>
          {[...searchParams.entries()].map(([key, value]) => `${key}=${value}`).join('&')}
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/spells']}>
        <Spells />
        <KeyedUrlParamsProbe />
      </MemoryRouter>
    );
    const probe = screen.getByTestId('keyed-params');
    const keyAfterLoad = probe.getAttribute('data-location-key');

    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('keyed-params')).toHaveTextContent('');
    // No navigation write: the location key is unchanged — the clean URL
    // never touched the history stack.
    expect(screen.getByTestId('keyed-params').getAttribute('data-location-key')).toBe(keyAfterLoad);
  });
});

// Inverted level range (2026-12-11 backlog — unexplained EmptyFilterState):
// levelMin=9 + levelMax=5 (via URL OR typed into the UI) passes through
// UNCLAMPED by design (filterUrl.js URL-vs-UI parity — the handlers coerce
// 0/NaN only, never compare min to max), so the lane renders 0 cards + the
// shared EmptyFilterState. The empty state now carries an inline hint
// explaining the inversion; the filter behavior itself is unchanged (no
// clamp, no swap — the inputs and the persisted key keep 9/5 verbatim).
describe('Spells — inverted level-range empty-state hint', () => {
  const levelThree = { index: 'level-three-spell', name: 'Level Three Spell', level: 3, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false };
  const hintFor = (min, max) => `Your minimum level (${min}) is higher than your maximum level (${max}).`;
  const noHint = () => expect(screen.queryByText(/higher than your maximum level/)).not.toBeInTheDocument();

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = [...mockSpells, levelThree];
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('renders the inversion hint with the empty state for an inverted URL range, Reset still works', () => {
    render(urlElement('levelMin=9&levelMax=5'));

    // 0 cards + the shared empty state ...
    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
    expect(screen.queryByTestId('spell-level-three-spell')).not.toBeInTheDocument();
    // ... WITH the explanatory hint carrying the filter's own numbers.
    expect(screen.getByText(hintFor(9, 5))).toBeInTheDocument();

    // The Reset affordance survives alongside the hint and clears the list.
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    noHint();
  });

  it('the inverted range passes through unclamped: inputs and persistence keep 9/5', () => {
    const { container } = render(urlElement('levelMin=9&levelMax=5'));

    // The controls echo the unclamped state exactly (pass-through contract —
    // no clamp, no swap anywhere in the lane).
    expect(screen.getByLabelText('Level Range')).toHaveValue(9);
    expect(container.querySelector('input[name="levelMax"]')).toHaveValue(5);
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ levelMin: 9, levelMax: 5 })
    );
  });

  it('typing the inverted range into the UI produces the identical hint', () => {
    const { container } = render(spellsElement());

    fireEvent.change(screen.getByLabelText('Level Range'), { target: { value: '9' } });
    fireEvent.change(container.querySelector('input[name="levelMax"]'), { target: { value: '5' } });

    // Identical result to the URL path: 0 cards, empty state WITH the hint.
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    expect(screen.getByText(hintFor(9, 5))).toBeInTheDocument();
  });

  it('shows no hint for a valid-range zero match (name filter)', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'zzqx', status: 'All' };
      }
      return null;
    });

    render(spellsElement());

    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    noHint();
  });

  it('treats equal bounds as NOT inverted: matching level renders cards; a zero match shows no hint', () => {
    // min == max is NOT an inversion (the hint condition is levelMin >
    // levelMax) — in both directions of the boundary.
    const { unmount } = render(urlElement('levelMin=3&levelMax=3'));

    expect(screen.getByTestId('spell-level-three-spell')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
    expect(screen.queryByText('No spells match your filters')).not.toBeInTheDocument();
    noHint();

    unmount();
    render(urlElement('levelMin=8&levelMax=8'));

    // No level-8 spell in the mocks — the empty state renders, but the
    // bounds are equal, so NO hint line appears.
    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    noHint();
  });

  it('works under the 2024 lane too — the hint path is version-agnostic', () => {
    mockRuleVersionState.ruleVersion = '2024';

    render(urlElement('levelMin=9&levelMax=5'));

    expect(screen.getByText(hintFor(9, 5))).toBeInTheDocument();
    // The MOUNT-time save lands under the 2024 key only — the version-keyed
    // persistence contract for the mount path (the Reset path is locked in
    // the Reset-URL suite; the 5e base key is never written under 2024).
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter2024',
      expect.objectContaining({ levelMin: 9, levelMax: 5 })
    );
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'spellFilter')).toBe(true);
  });
});

// Regression (2026-12-10 QA run 5 — URL-vs-UI level-range clamp parity):
// ?levelMin=9&levelMax=0 persisted min>max unclamped, while the UI's levelMax
// handler (`parseInt(v) || 9`) can never produce levelMax=0 — typing 0 yields
// the default 9. paramsToFilter now clamps the same way (unit-locked in
// filterUrl.test.js), so the URL path yields the identical filter state the
// UI would AND the inputs/cards echo the clamped state.
describe('Spells — URL level-range clamp parity', () => {
  const levelNine = { index: 'level-nine-spell', name: 'Level Nine Spell', level: 9, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false };
  const levelThree = { index: 'level-three-spell', name: 'Level Three Spell', level: 3, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false };

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = [...mockSpells, levelNine, levelThree];
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('clamps ?levelMin=9&levelMax=0 to the UI-equivalent 9/9, drives the card set, and persists the clamped filter', () => {
    const { container } = render(urlElement('levelMin=9&levelMax=0'));

    // The clamped filter drives the rendered cards: the level-9 spell shows,
    // the level-0 and level-3 mocks do not.
    expect(screen.getByTestId('spell-level-nine-spell')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
    expect(screen.queryByTestId('spell-level-three-spell')).not.toBeInTheDocument();
    // The inputs echo the clamped state (exactly what the UI shows after
    // levelMin=9 + typing 0 into levelMax).
    expect(screen.getByLabelText('Level Range')).toHaveValue(9);
    expect(container.querySelector('input[name="levelMax"]')).toHaveValue(9);

    // The mount-time save persists the CLAMPED filter, never min>max.
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ levelMin: 9, levelMax: 9 })
    );
  });
});

// Regression (2026-12-10 QA — ?name= URL-param bypass): a 60-char ?name=
// param bypassed the input's maxLength, rendered the "Name should be less
// than 50 characters" alert, AND persisted to the version's filter key — the
// next bare visit re-showed the alert. paramsToFilter clamps the URL name
// (unit-locked in filterUrl.test.js) and loadSpellFilter clamps persisted
// names the same way, so neither path can produce the alert state.
describe('Spells — name-length clamp parity', () => {
  const longName = 'x'.repeat(60);
  const clampedName = longName.slice(0, 49);

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('clamps an over-length ?name= param: no alert, 49-char input, clamped persistence', () => {
    render(urlElement(`name=${longName}`));

    expect(screen.queryByText('Name should be less than 50 characters')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue(clampedName);
    expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', '49');

    // The mount-time save persists the CLAMPED name — the next bare visit
    // loads a clean filter, never the alert state.
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ name: clampedName })
    );
  });

  it('clamps a corrupt persisted name on a bare visit and rewrites the key', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: longName, status: 'All' };
      }
      return null;
    });

    render(spellsElement());

    expect(screen.queryByText('Name should be less than 50 characters')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue(clampedName);
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ name: clampedName })
    );
  });
});

// Regression (2026-12-10 QA backlog — ?name= address-bar normalization): a
// 60-char ?name= clamps into the filter (input + persisted key — locked in
// the suite above), but the raw param stayed in the ADDRESS BAR, so the URL
// misrepresented the active filter. The mount effect now normalizes it via
// normalizeNameParam (unit-locked in filterUrl.test.js — history.state +
// sibling params preserved). The lane is MemoryRouter-tested, so the effect's
// window.location target is jsdom's URL: set it to the deep link under test
// and reset it around every test here (jsdom's URL persists across tests in
// a file — ThemeContext pattern).
describe('Spells — ?name= address-bar normalization', () => {
  const longName = 'x'.repeat(60);
  const clampedName = longName.slice(0, 49);

  const setSearch = (search) => {
    window.history.replaceState(null, '', `/spells${search}`);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
    setSearch('');
  });

  afterEach(() => {
    // Leave the clean base URL for any suite that runs after this one.
    setSearch('');
  });

  it('cold-load clamps the filter AND rewrites the address bar, siblings preserved', () => {
    setSearch(`?name=${longName}&index=fire-bolt`);

    render(urlElement(`name=${longName}&index=fire-bolt`));

    // Existing clamp behavior, regression-locked next to the rewrite: the
    // input AND the persisted key hold the 49-char name.
    expect(screen.getByLabelText('Name')).toHaveValue(clampedName);
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ name: clampedName })
    );
    // Address bar: the raw 60-char param is gone, the clamped one is in,
    // and the sibling ?index= survived the rewrite.
    expect(window.location.search).toBe(`?name=${clampedName}&index=fire-bolt`);
  });

  it('leaves the address bar untouched when ?name= is valid or absent (no churn)', () => {
    // At-boundary name: nothing to normalize, nothing written. The spy is
    // installed AFTER setSearch so the fixture's own replaceState write is
    // not mistaken for the lane's (the spy counts only the mount effect).
    const atBound = 'y'.repeat(49);
    setSearch(`?name=${atBound}`);
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');
    const { unmount } = render(urlElement(`name=${atBound}`));
    expect(replaceStateSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe(`?name=${atBound}`);

    // No name param at all: normal visits never touch the history stack.
    unmount();
    setSearch('?index=fire-bolt');
    replaceStateSpy.mockClear(); // drop the fixture's setSearch write
    render(urlElement('index=fire-bolt'));
    expect(replaceStateSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?index=fire-bolt');

    replaceStateSpy.mockRestore();
  });
});

// Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
// page title): the rules-lane .page-header + h1.card-title pattern
// (Conditions.jsx), exactly one h1 carrying the lane's nav title, above the
// filter form AND the list.
describe('Spells — page heading (one h1 per page)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('renders exactly one h1 with the lane title, above the filter form and the list', () => {
    const { container } = render(spellsElement());

    const headings = document.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    const heading = headings[0];
    expect(heading).toHaveTextContent('Spells');
    expect(heading).toHaveClass('card-title');
    const pageHeader = heading.closest('.page-header');
    expect(pageHeader).not.toBeNull();

    // Document-order lock (jsdom has no geometry — WeaponMastery2024.test.jsx
    // pattern): the header precedes the filter form and the spell cards.
    const filterForm = container.querySelector('.filter-form');
    expect(filterForm).not.toBeNull();
    expect(pageHeader.compareDocumentPosition(filterForm)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const firstCard = screen.getByTestId('spell-fire-bolt');
    expect(pageHeader.compareDocumentPosition(firstCard)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// Bookmarked-filter parity (2026-12-11 backlog): the lane persisted
// spellsBookmarked/spellsBookmarked2024 with NO filter consumer. It now
// mirrors the sibling bookmark lanes (monsters/magic-items/equipment):
// DEFAULT_SPELL_FILTER carries bookmarked:'All', SpellFilter renders the
// shared 3-option select, BOTH load paths normalize the legacy 'Bookmarked'
// value to 'true', and filterSpells branches through matchesBookmarkedFilter
// (the predicate directions are unit-locked in useSpellFilter.test.js — the
// tests here lock the LANE's key wiring and legacy normalization).
describe('Spells — bookmarked filter parity', () => {
  const filterWith = (bookmarked) => ({ castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked });

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('Bookmarked Only shows only the bookmarked spells — the 5e view reads the unsuffixed key only', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return filterWith('true');
      if (key === 'spellsBookmarked') return ['fire-bolt'];
      // A 2024-side list the 5e view must NOT consume (union-read trap).
      if (key === 'spellsBookmarked2024') return ['acid-splash'];
      return null;
    });

    render(spellsElement());

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-acid-splash')).not.toBeInTheDocument();
  });

  it('normalizes a legacy persisted "Bookmarked" value to "true" (storage path)', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return filterWith('Bookmarked');
      if (key === 'spellsBookmarked') return ['fire-bolt'];
      return null;
    });

    const { container } = render(spellsElement());

    // The select displays Bookmarked Only (never the raw legacy value), the
    // list is filtered by the Bookmarked Only semantics, and the mount-time
    // save persists the normalized value.
    const select = container.querySelector('select[name="bookmarked"]');
    expect(select).toHaveValue('true');
    expect(select.options[select.selectedIndex].textContent).toBe('Bookmarked Only');
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-acid-splash')).not.toBeInTheDocument();
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ bookmarked: 'true' })
    );
  });

  it('normalizes a legacy "Bookmarked" URL param to "true" (URL path)', () => {
    render(
      <MemoryRouter initialEntries={['/spells?bookmarked=Bookmarked']}>
        <Spells />
      </MemoryRouter>
    );

    const select = document.querySelector('select[name="bookmarked"]');
    expect(select).toHaveValue('true');
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ bookmarked: 'true' })
    );
  });

  it('reads the version-scoped bookmark list under 2024 — no cross-version bleed', () => {
    mockRuleVersionState.ruleVersion = '2024';
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter2024') return filterWith('true');
      if (key === 'spellsBookmarked2024') return ['acid-splash'];
      // The 5e keys hold values the 2024 view must NOT consume:
      if (key === 'spellsBookmarked') return ['fire-bolt'];
      return null;
    });

    render(spellsElement());

    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
  });
});

// Regression (bug-spells-enum-filter-params-unvalidated): castingTime/class/
// status/bookmarked are select-backed axes with a fixed option vocabulary, but
// paramsToFilter passed URL values through untouched — ?castingTime=Bogus
// produced a filter state the controlled <select> cannot represent (the select
// fell back to "All" while the castingTime/class predicates excluded EVERYTHING
// and the status predicate silently no-op'd) AND persisted the garbage. The
// empty state then blamed the filters while every visible control read "All".
// paramsToFilter now clamps each enum param to the shared vocabulary (locked
// per-axis in filterUrl.test.js); the parameterized case here locks the LANE's
// three-way agreement contract: displayed select, card set, persisted key.
describe('Spells — URL enum-vocabulary clamp parity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it.each(['castingTime', 'class', 'status', 'bookmarked'])(
    'clamps ?%s=Bogus to All: select shows All, cards render, clamped filter persists',
    (axis) => {
      const { container } = render(urlElement(`${axis}=Bogus`));

      // The select reads back 'All' (the clamped value) — no divergent state.
      expect(container.querySelector(`select[name="${axis}"]`)).toHaveValue('All');
      // The clamped filter drives the card set: 'All' excludes nothing, so
      // both mock spells render (the pre-fix bug rendered ZERO cards).
      expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
      expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
      // The mount-time save persists the CLAMPED filter, never the garbage.
      expect(setLocalStorageItem).toHaveBeenCalledWith(
        'spellFilter',
        expect.objectContaining({ [axis]: 'All' })
      );
    }
  );
});

// First version-toggle flip (2026-12-13 QA backlog): toggling into a version
// whose filter key doesn't exist yet seeds DEFAULTS and clears the visible
// filter mid-session. The owner-approved remedy is a TRANSIENT hint
// (FilterFreshStartNotice — its contract is locked in
// FilterFreshStartNotice.test.jsx); these tests lock the LANE wiring: the
// hint renders in the REMOUNTED tree near the filter form, the typed filter
// is NOT carried across (the per-version key design is preserved), and the
// outgoing key is never clobbered by the incoming lane's save effect.
describe('Spells — version-switch fresh-filter hint wiring', () => {
  const fiveeFilter = (name) => ({ castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name, status: 'All', bookmarked: 'All' });

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
    mockRuleVersionState.versionSwitch = null;
  });

  it('after a REMOUNTED toggle into a keyless version with a non-default outgoing filter: hint renders, input seeds defaults, outgoing key untouched', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return fiveeFilter('fire');
      return null; // spellFilter2024 missing — the first 2024 visit
    });

    // Playbook convention: version swaps simulate the subtree REMOUNT
    // (unmount + fresh render — the production ErrorBoundaryCatcher
    // key={ruleVersion} path), never a same-tree rerender.
    const { unmount } = render(spellsElement());
    // No signal yet (the 5e session pre-toggle): the hint stays absent.
    expect(screen.queryByTestId('filter-fresh-start-notice')).not.toBeInTheDocument();
    unmount();
    setLocalStorageItem.mockClear(); // drop the 5e phase's mount-time seed write

    mockRuleVersionState.ruleVersion = '2024';
    mockRuleVersionState.versionSwitch = { from: '5e', to: '2024' };
    const { container } = render(spellsElement());

    const hint = screen.getByTestId('filter-fresh-start-notice');
    expect(hint).toHaveTextContent('2024');
    expect(hint).toHaveTextContent('5e');
    // Near the filter form: document order places the hint after the form.
    const filterForm = container.querySelector('.filter-form');
    expect(filterForm.compareDocumentPosition(hint)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The per-version key design holds: the typed 5e filter is NOT carried
    // over — the incoming lane seeds its defaults ...
    expect(screen.getByLabelText('Name')).toHaveValue('');
    // ... and the save effect writes ONLY the incoming version's key:
    // spellFilter keeps name:"fire" (never clobbered), spellFilter2024 is
    // seeded + persisted with the defaults.
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'spellFilter')).toBe(true);
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter2024',
      expect.objectContaining({ name: '' })
    );
  });

  // Regression: bug-filter-fresh-start-hint-false-with-url-params — the
  // lane mounted from a share-link URL carrying a filter param (?name=gale):
  // the nav toggle keeps the params, loadSpellFilter's URL branch WINS, and
  // the incoming key gets seeded with the URL filter — so the filters do NOT
  // "start fresh" and the hint's claim would be false. The hint must stay
  // silent whenever the mount filter is non-default, no matter how the
  // other criteria read.
  it('renders no hint when the lane mounted from a URL filter param — the filter carries over, it does not start fresh', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return fiveeFilter('fire'); // non-default outgoing ...
      return null; // ... and spellFilter2024 missing — criteria 2+4 would qualify
    });
    mockRuleVersionState.ruleVersion = '2024';
    mockRuleVersionState.versionSwitch = { from: '5e', to: '2024' };

    render(urlElement('name=gale'));

    // The URL filter applies (NOT fresh defaults) ...
    expect(screen.getByLabelText('Name')).toHaveValue('gale');
    // ... so the "start fresh" claim is false and the hint must NOT render.
    expect(screen.queryByTestId('filter-fresh-start-notice')).not.toBeInTheDocument();
    // The carried filter persists under the incoming key (the URL branch's
    // seed — unchanged behavior, locked so the suppression above cannot be
    // mistaken for the URL branch regressing).
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter2024',
      expect.objectContaining({ name: 'gale' })
    );
  });

  it('renders no hint when the incoming version already has a saved filter (nothing lost)', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return fiveeFilter('fire');
      if (key === 'spellFilter2024') return fiveeFilter('shield');
      return null;
    });
    mockRuleVersionState.ruleVersion = '2024';
    mockRuleVersionState.versionSwitch = { from: '5e', to: '2024' };

    render(spellsElement());

    expect(screen.queryByTestId('filter-fresh-start-notice')).not.toBeInTheDocument();
    // The saved 2024 filter loads intact — the criterion-2 shape.
    expect(screen.getByLabelText('Name')).toHaveValue('shield');
  });

  // Cross-tab storage-event ADOPTION (run-66 backlog — the race-dependent
  // hint): the signal arrives tagged via:'storage' and the incoming key's
  // presence CANNOT gate the decision — the toggling tab's save effect seeds
  // that key (often with defaults) before this tab's remount initializer
  // reads it. The lane wiring locks the adoption states end-to-end; the
  // decision's unit legs live in filterFreshStartHint.test.js.
  it('renders the hint on cross-tab ADOPTION even when the incoming key was already seeded with defaults (adverse-race seed)', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return fiveeFilter('fire');
      // spellFilter2024 already seeded by the OTHER tab's save effect — the
      // adverse-race state the pre-fix key-presence gate wrongly silenced.
      if (key === 'spellFilter2024') return fiveeFilter('');
      return null;
    });
    mockRuleVersionState.ruleVersion = '2024';
    mockRuleVersionState.versionSwitch = { from: '5e', to: '2024', via: 'storage' };

    render(spellsElement());

    expect(screen.getByTestId('filter-fresh-start-notice')).toHaveTextContent('2024');
    expect(screen.getByTestId('filter-fresh-start-notice')).toHaveTextContent('5e');
    // The mount started fresh (defaults), and this tab never clobbers the
    // outgoing key — the retained 5e filter returns on switch-back.
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'spellFilter')).toBe(true);
  });

  it('renders no hint on cross-tab ADOPTION when the incoming key holds a NON-DEFAULT saved filter — it loads, nothing lost', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return fiveeFilter('fire');
      if (key === 'spellFilter2024') return fiveeFilter('shield');
      return null;
    });
    mockRuleVersionState.ruleVersion = '2024';
    mockRuleVersionState.versionSwitch = { from: '5e', to: '2024', via: 'storage' };

    render(spellsElement());

    expect(screen.queryByTestId('filter-fresh-start-notice')).not.toBeInTheDocument();
    // The adopting tab's own saved 2024 filter loads — not a fresh start.
    expect(screen.getByLabelText('Name')).toHaveValue('shield');
  });

  // The production cold-first-flip timing: the incoming dataset loads AFTER
  // the lane mounts, and the save effect seeds the incoming key in that
  // window — BEFORE the notice (behind the loading early-return) can mount.
  // The decision must be captured at LANE MOUNT time or the hint never
  // shows on the exact flip it exists for (found live, 2026-12-13).
  it('captures the decision at lane MOUNT time — a cold flip whose key gets seeded while loading still shows the hint', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return fiveeFilter('fire');
      return null; // spellFilter2024 missing at mount
    });
    mockRuleVersionState.ruleVersion = '2024';
    mockRuleVersionState.versionSwitch = { from: '5e', to: '2024' };

    // Cold first flip: the incoming dataset is still loading — the lane
    // renders the loading branch, no hint yet.
    useVersionedDataState.loading = true;
    const { rerender } = render(spellsElement());
    expect(screen.queryByTestId('filter-fresh-start-notice')).not.toBeInTheDocument();
    expect(screen.getByText('Loading spells...')).toBeInTheDocument();

    // The data lands; meanwhile the save effect's seed write for the
    // incoming key HAS landed in storage (mirror it in the read mock).
    useVersionedDataState.loading = false;
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return fiveeFilter('fire');
      if (key === 'spellFilter2024') return fiveeFilter('');
      return null;
    });
    rerender(spellsElement()); // fresh element — re-reads the mutable mocks

    // The hint SURVIVES the window: it was decided at mount, not at notice
    // mount (a notice-mount decision would read the now-present key and
    // render nothing here).
    expect(screen.getByTestId('filter-fresh-start-notice')).toHaveTextContent('2024');
    expect(screen.getByLabelText('Name')).toHaveValue('');
  });

  it('renders no hint on a cold load under 2024 with a stale non-default 5e key (no toggle happened)', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return fiveeFilter('fire');
      return null;
    });
    mockRuleVersionState.ruleVersion = '2024';
    mockRuleVersionState.versionSwitch = null;

    render(spellsElement());

    expect(screen.queryByTestId('filter-fresh-start-notice')).not.toBeInTheDocument();
  });
});