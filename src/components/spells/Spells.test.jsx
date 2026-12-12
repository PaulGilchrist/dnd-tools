import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { StrictMode } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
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

  it('never persists the previous version filter into the 5e key when toggling 2024->5e', () => {
    const filter2024 = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'fire', status: 'All' };
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter2024') return filter2024;
      if (key === 'spellFilter') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'acid', status: 'All' };
      }
      return null;
    });
    mockRuleVersionState.ruleVersion = '2024';

    const { rerender } = render(spellsElement());

    setLocalStorageItem.mockClear(); // drop the mount-time seed write
    mockRuleVersionState.ruleVersion = '5e';
    rerender(spellsElement());

    const writesTo5eKey = setLocalStorageItem.mock.calls.filter(([key]) => key === 'spellFilter');
    expect(writesTo5eKey.length).toBeGreaterThan(0);
    for (const [, value] of writesTo5eKey) {
      expect(value).not.toEqual(filter2024);
      expect(value.name).toBe('acid');
    }
  });

  it('never persists the 5e filter into spellFilter2024 when toggling 5e->2024', () => {
    const filter5e = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'mage armor', status: 'All' };
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return filter5e;
      if (key === 'spellFilter2024') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'shield', status: 'All' };
      }
      return null;
    });
    mockRuleVersionState.ruleVersion = '5e';

    const { rerender } = render(spellsElement());

    setLocalStorageItem.mockClear();
    mockRuleVersionState.ruleVersion = '2024';
    rerender(spellsElement());

    const writesTo2024Key = setLocalStorageItem.mock.calls.filter(([key]) => key === 'spellFilter2024');
    expect(writesTo2024Key.length).toBeGreaterThan(0);
    for (const [, value] of writesTo2024Key) {
      expect(value).not.toEqual(filter5e);
      expect(value.name).toBe('shield');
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

  it('renders the empty state for a zero-match filter with no deep-link target (suppression is notice-conditional)', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return nameFilter('zzqx');
      return null;
    });

    render(spellsElement());

    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
    expect(screen.getByText('No spells match your filters')).toBeInTheDocument();
  });
});

// Regression: cross-version deep links were a silent no-op — a target that
// exists only in the OTHER rule version's dataset (e.g. a 2024-only spell
// under 5e) rendered no card AND no notice. The filter-reset DeepLinkHidden
// Notice must NOT fire for these (its Reveal cannot uncover a version-gated
// target); the lane renders a version-aware notice whose switch action goes
// through the RuleVersionContext setter (never a raw localStorage write).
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

  it('renders no notice when the target is absent from BOTH versions', async () => {
    useVersionedDataState.data = mockSpells;
    fetchAndCache.mockImplementation(() => Promise.resolve([arcaneVigor]));

    render(spellsWithTarget('/spells?index=nonexistent'));

    // Let the sibling lookup settle before asserting silence.
    await waitFor(() => expect(fetchAndCache).toHaveBeenCalled());
    expect(screen.queryByTestId('version-gated-content-notice')).not.toBeInTheDocument();
    expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
  });
});

// Regression: "Copy link" used to fail silently — a rejected/absent
// clipboard write produced no feedback at all. Success must still show
// "Link copied"; failure must show a status message PLUS the URL as
// selectable read-only text, and the rejection must never go unhandled.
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

  it('shows the manual-copy fallback with the URL when the clipboard write rejects', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeText.mockRejectedValue(new DOMException('Write permission denied', 'NotAllowedError'));

    render(spellsElement());
    fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

    const status = await screen.findByText(/Couldn't copy the link/);
    expect(status).toHaveAttribute('role', 'status');

    // The URL the handler attempted to copy is offered as selectable text
    const input = screen.getByLabelText('Link to copy manually');
    expect(input).toHaveAttribute('readonly');
    expect(input).toHaveValue(writeText.mock.calls[0][0]);
    expect(input.value).toContain('?');

    // The rejection was handled — the only console output is the deliberate warn
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('shows the manual-copy fallback when the Clipboard API is unavailable', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setClipboard(undefined); // non-secure context / old browser

    render(spellsElement());
    fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

    expect(await screen.findByText(/Couldn't copy the link/)).toHaveAttribute('role', 'status');
    const input = screen.getByLabelText('Link to copy manually');
    expect(input).toHaveAttribute('readonly');
    expect(input.value).not.toBe('');
    warn.mockRestore();
  });

  it('clears the fallback when a later copy attempt succeeds', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeText.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));

    render(spellsElement());
    const button = screen.getByRole('button', { name: /copy link/i });

    fireEvent.click(button);
    expect(await screen.findByText(/Couldn't copy the link/)).toBeInTheDocument();

    writeText.mockResolvedValueOnce(undefined);
    fireEvent.click(button);

    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    expect(screen.queryByText(/Couldn't copy the link/)).not.toBeInTheDocument();
    warn.mockRestore();
  });

  // Regression: 2026-12-09 (run 2) — "Link copied" could linger over the
  // manual-copy fallback: copyLink reset copyFailedUrl but never reset
  // `copied`, so a denied retry within the 2s success window rendered BOTH
  // statuses. Each copy attempt must clear the copied status at its start.
  it('clears the copied status at the start of a denied retry after a success', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeText.mockResolvedValue(undefined);

    render(spellsElement());
    const button = screen.getByRole('button', { name: /copy link/i });

    // Success first: "Link copied" is on screen
    fireEvent.click(button);
    expect(await screen.findByText('Link copied')).toBeInTheDocument();

    // Denied retry INSIDE the 2s window: the copied status is cleared at the
    // attempt's start (synchronously with the click), before the rejection.
    writeText.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    fireEvent.click(button);
    expect(screen.queryByText('Link copied')).not.toBeInTheDocument();

    // The fallback then renders alone — the two statuses never coexist.
    expect(await screen.findByText(/Couldn't copy the link/)).toBeInTheDocument();
    expect(screen.queryByText('Link copied')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Link to copy manually')).toBeInTheDocument();
    warn.mockRestore();
  });

  // Regression: the share row is interactive chrome (Copy-link button +
  // manual-copy fallback) that used to leak into print output — same class
  // as the navbar/rules-search leaks. The no-print utility class
  // (print.css: body .no-print { display: none }) is the lock.
  it('marks the share row no-print so interactive chrome stays out of print output', () => {
    const { container } = render(spellsElement());

    expect(container.querySelector('.filter-share')).toHaveClass('no-print');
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

  it('repairs the wrong-typed fields and renders the lane instead of crashing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(spellsElement());

    // The repaired filter (name '', levelMin 0, levelMax 9) matches everything:
    // both spells render, and the Name input shows the default ''.
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('');
    // The repair is discoverable — one warn naming the repaired keys.
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('name'));
    warn.mockRestore();
  });

  it('persists the repaired filter back to the version key on mount', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(spellsElement());

    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter2024',
      expect.objectContaining({ name: '', levelMin: 0, levelMax: 9 })
    );
    warn.mockRestore();
  });
});

// Empty-state parity (2026-12-10 backlog): spells adopted the shared
// EmptyFilterState component used by monsters/magic-items/equipment — the
// wording must stay verbatim and Reset must restore + persist the defaults.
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

  it('renders the shared empty state with the verbatim spells wording', () => {
    render(spellsElement());

    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    expect(screen.getByText('Try broadening your search or resetting the filters.')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
  });

  it('Reset restores the default filters, re-renders the list, and persists the reset', () => {
    render(spellsElement());
    setLocalStorageItem.mockClear(); // drop the mount-time seed write

    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    // Reset restores DEFAULT_SPELL_FILTER verbatim — including the
    // bookmarked field added by the 2026-12-11 bookmark-filter parity work.
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', {
      castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked: 'All',
    });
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

  const urlElement = (query) => (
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
    render(urlElement(`${deepLinkQuery}&index=zzqx-nonexistent`));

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
    // The reset still persists the defaults (no regression of the storage
    // contract the suite above locks).
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', {
      castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked: 'All',
    });
  });

  it('persists the defaults under the 2024 key too — the reset is version-agnostic', () => {
    mockRuleVersionState.ruleVersion = '2024';

    render(urlElement(deepLinkQuery));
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
    // hasFilterParams gates the URL write — the Reset must not push a
    // duplicate history entry for a URL that carries nothing to strip.
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') {
        return { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'zzqx', status: 'All' };
      }
      return null;
    });

    render(urlElement(''));

    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('url-params')).toHaveTextContent('');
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

  const urlElement = (query) => (
    <MemoryRouter initialEntries={[`/spells?${query}`]}><Spells /></MemoryRouter>
  );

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
    expect(screen.queryByText(/higher than your maximum level/)).not.toBeInTheDocument();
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

  it('treats equal bounds as NOT inverted: a matching level renders cards, no empty state', () => {
    render(urlElement('levelMin=3&levelMax=3'));

    expect(screen.getByTestId('spell-level-three-spell')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
    expect(screen.queryByText('No spells match your filters')).not.toBeInTheDocument();
    noHint();
  });

  it('shows no hint for an equal-bounds zero match (min == max is not an inversion)', () => {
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
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter2024',
      expect.objectContaining({ levelMin: 9, levelMax: 5 })
    );
    // The 5e base key is never written under 2024.
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'spellFilter')).toBe(true);
  });
});

// Regression (2026-12-10 QA run 5 — URL-vs-UI level-range clamp parity):
// ?levelMin=9&levelMax=0 persisted min>max unclamped, while the UI's levelMax
// handler (`parseInt(v) || 9`) can never produce levelMax=0 — typing 0 yields
// the default 9. paramsToFilter now clamps the same way, so the URL path
// yields the identical filter state the UI would AND the mount-time save
// persists the clamped values.
describe('Spells — URL level-range clamp parity', () => {
  const levelNine = { index: 'level-nine-spell', name: 'Level Nine Spell', level: 9, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false };
  const levelThree = { index: 'level-three-spell', name: 'Level Three Spell', level: 3, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false };

  const urlElement = (query) => (
    <MemoryRouter initialEntries={[`/spells?${query}`]}><Spells /></MemoryRouter>
  );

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

  it('leaves well-ranged ?levelMin=1&levelMax=5 untouched', () => {
    render(urlElement('levelMin=1&levelMax=5'));

    expect(screen.getByTestId('spell-level-three-spell')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-level-nine-spell')).not.toBeInTheDocument();
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ levelMin: 1, levelMax: 5 })
    );
  });

  it('persists the clamped filter under the 2024 version key too', () => {
    mockRuleVersionState.ruleVersion = '2024';

    render(urlElement('levelMin=9&levelMax=0'));

    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter2024',
      expect.objectContaining({ levelMin: 9, levelMax: 9 })
    );
    // The 5e base key is never written under 2024.
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'spellFilter')).toBe(true);
  });
});

// Regression (2026-12-10 QA — ?name= URL-param bypass): a 60-char ?name=
// param bypassed the input's maxLength, rendered the "Name should be less
// than 50 characters" alert, AND persisted to the version's filter key — the
// next bare visit re-showed the alert. paramsToFilter now clamps the URL
// name to MAX_NAME_LENGTH, and loadSpellFilter clamps persisted names the
// same way, so neither path can produce the alert state.
describe('Spells — name-length clamp parity', () => {
  const longName = 'x'.repeat(60);
  const clampedName = longName.slice(0, 49);

  const urlElement = (query) => (
    <MemoryRouter initialEntries={[`/spells?${query}`]}><Spells /></MemoryRouter>
  );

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

  it('passes a name at the bound through and still filters the list', () => {
    render(urlElement('name=fire'));

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-acid-splash')).not.toBeInTheDocument();
    expect(screen.queryByText('Name should be less than 50 characters')).not.toBeInTheDocument();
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
// normalizeNameParam (history.replaceState — history.state + sibling params
// preserved, pattern: ThemeContext's consumeThemeParam). The lane is
// MemoryRouter-tested, so the effect's window.location target is jsdom's
// URL: set it to the deep link under test and reset it around every test
// here (jsdom's URL persists across tests in a file — ThemeContext pattern).
describe('Spells — ?name= address-bar normalization', () => {
  const longName = 'x'.repeat(60);
  const clampedName = longName.slice(0, 49);

  const setSearch = (search) => {
    window.history.replaceState(null, '', `/spells${search}`);
  };

  const urlElement = (query) => (
    <MemoryRouter initialEntries={[`/spells?${query}`]}><Spells /></MemoryRouter>
  );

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

  it('leaves an at-boundary ?name= address bar byte-identical (no churn)', () => {
    const atBound = 'y'.repeat(49);
    setSearch(`?name=${atBound}`);
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    render(urlElement(`name=${atBound}`));

    expect(replaceStateSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe(`?name=${atBound}`);
    replaceStateSpy.mockRestore();
  });

  it('leaves a no-name URL untouched (no churn on normal visits)', () => {
    setSearch('?index=fire-bolt');
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    render(urlElement('index=fire-bolt'));

    expect(replaceStateSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?index=fire-bolt');
    replaceStateSpy.mockRestore();
  });

  it('normalizes exactly once under StrictMode double-effect (idempotent)', () => {
    setSearch(`?name=${longName}`);
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    render(
      <StrictMode>
        <MemoryRouter initialEntries={[`/spells?name=${longName}`]}><Spells /></MemoryRouter>
      </StrictMode>
    );

    expect(replaceStateSpy).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe(`?name=${clampedName}`);
    replaceStateSpy.mockRestore();
  });
});

// Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
// page title): the rules-lane .page-header + h1.card-title pattern
// (Conditions.jsx), exactly one h1 carrying the lane's nav title, above the
// filter form AND the list. The lane is version-shared: the identical heading
// renders under both rule versions (Feats.test.jsx heading-suite pattern).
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

  it('renders the identical heading under 2024 — the lane is version-shared', () => {
    mockRuleVersionState.ruleVersion = '2024';

    render(spellsElement());

    const headings = document.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Spells');
    expect(headings[0].closest('.page-header')).not.toBeNull();
    // The list still renders under the sibling version.
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
  });
});

// Bookmarked-filter parity (2026-12-11 backlog): the lane persisted
// spellsBookmarked/spellsBookmarked2024 with NO filter consumer. It now
// mirrors the sibling bookmark lanes (monsters/magic-items/equipment):
// DEFAULT_SPELL_FILTER carries bookmarked:'All', SpellFilter renders the
// shared 3-option select, BOTH load paths normalize the legacy 'Bookmarked'
// value to 'true', and filterSpells branches through matchesBookmarkedFilter.
describe('Spells — bookmarked filter parity', () => {
  const filterWith = (bookmarked) => ({ castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked });

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('seeds the default bookmarked field on a bare visit (mount-write lock)', () => {
    render(spellsElement());

    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ bookmarked: 'All' })
    );
  });

  it('Bookmarked Only shows only the bookmarked spells', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return filterWith('true');
      if (key === 'spellsBookmarked') return ['fire-bolt'];
      return null;
    });

    render(spellsElement());

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-acid-splash')).not.toBeInTheDocument();
  });

  it('Not Bookmarked hides the bookmarked spells', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return filterWith('false');
      if (key === 'spellsBookmarked') return ['fire-bolt'];
      return null;
    });

    render(spellsElement());

    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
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

  it('and vice versa — the 5e view reads the unsuffixed key only', () => {
    getLocalStorageItem.mockImplementation((key) => {
      if (key === 'spellFilter') return filterWith('true');
      if (key === 'spellsBookmarked') return ['fire-bolt'];
      if (key === 'spellsBookmarked2024') return ['acid-splash'];
      return null;
    });

    render(spellsElement());

    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-acid-splash')).not.toBeInTheDocument();
  });
});

// Regression (bug-spells-enum-filter-params-unvalidated): castingTime/class/
// status/bookmarked are select-backed axes with a fixed option vocabulary, but
// paramsToFilter passed URL values through untouched — ?castingTime=Bogus
// produced a filter state the controlled <select> cannot represent (the select
// fell back to "All" while the castingTime/class predicates excluded EVERYTHING
// and the status predicate silently no-op'd) AND persisted the garbage. The
// empty state then blamed the filters while every visible control read "All".
// paramsToFilter now clamps each enum param to the shared vocabulary
// (spellFilterOptions.js), so the effective filter, the displayed selects, and
// the persisted key always agree.
describe('Spells — URL enum-vocabulary clamp parity', () => {
  const urlElement = (query) => (
    <MemoryRouter initialEntries={[`/spells?${query}`]}><Spells /></MemoryRouter>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('clamps ?castingTime=Bogus to All: select shows All, cards render, clamped filter persists', () => {
    const { container } = render(urlElement('castingTime=Bogus'));

    // The select reads back 'All' (the clamped value) — no divergent state.
    expect(container.querySelector('select[name="castingTime"]')).toHaveValue('All');
    // The clamped filter drives the card set: 'All' excludes nothing, so both
    // mock spells render (the pre-fix bug rendered ZERO cards).
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    // The mount-time save persists the CLAMPED filter, never the garbage.
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ castingTime: 'All' })
    );
  });

  it('clamps ?class=Bogus to All: select shows All, cards render, clamped filter persists', () => {
    const { container } = render(urlElement('class=Bogus'));

    expect(container.querySelector('select[name="class"]')).toHaveValue('All');
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ class: 'All' })
    );
  });

  it('clamps ?status=Bogus to All: select shows All, cards render, clamped filter persists', () => {
    const { container } = render(urlElement('status=Bogus'));

    // The pre-fix status axis silently no-op'd on garbage (the predicate's
    // ===-chain matched nothing); the clamp makes it an explicit 'All' so the
    // persisted key agrees with the displayed select.
    expect(container.querySelector('select[name="status"]')).toHaveValue('All');
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ status: 'All' })
    );
  });

  it('clamps ?bookmarked=Bogus to All: select shows All, cards render, clamped filter persists', () => {
    const { container } = render(urlElement('bookmarked=Bogus'));

    expect(container.querySelector('select[name="bookmarked"]')).toHaveValue('All');
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ bookmarked: 'All' })
    );
  });

  // Control: a valid enum value passes through and drives the filter (no
  // divergence — select, card set, and persisted key agree).
  it('passes a valid ?castingTime=Action through: select shows Action, Action spells render', () => {
    const { container } = render(urlElement('castingTime=Action'));

    expect(container.querySelector('select[name="castingTime"]')).toHaveValue('Action');
    // Both mocks are '1 action' — they match the Action filter.
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('spell-acid-splash')).toBeInTheDocument();
    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter',
      expect.objectContaining({ castingTime: 'Action' })
    );
  });

  it('clamps under the 2024 version key too — the boundary is version-agnostic', () => {
    mockRuleVersionState.ruleVersion = '2024';

    render(urlElement('castingTime=Bogus'));

    expect(setLocalStorageItem).toHaveBeenCalledWith(
      'spellFilter2024',
      expect.objectContaining({ castingTime: 'All' })
    );
    // The 5e base key is never written under 2024.
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'spellFilter')).toBe(true);
  });
});