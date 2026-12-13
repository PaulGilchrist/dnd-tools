// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams, useNavigate } from 'react-router-dom';
import Spells from './Spells';

const useVersionedDataState = { data: [], loading: false };
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

// Mirrors Spells.test.jsx's mock set (data, rule version, scroll, Spell card,
// storage) — this file locks ONE behavior the shared suite does not cover:
// Back/Forward navigation that changes filter params must re-apply the URL
// filter (bug-spells-url-filter-params-not-reapplied-on-back — the filter
// used to load from ?params only at mount, so Back onto a param-carrying
// entry left the address bar asserting a filter the UI ignored).
vi.mock('../../hooks/useVersionedData', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useVersionedData: vi.fn(() => useVersionedDataState) };
});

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
    <div id={spell?.index} data-testid={`spell-${spell?.index}`}>
      <span>{spell?.name}</span>
    </div>
  )),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
  // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
  // through; only the storage functions are replaced (Spells.test.jsx recipe).
  const actual = await importOriginal();
  const mockGetLocalStorageItem = vi.fn(() => null);
  return {
    ...actual,
    getLocalStorageItem: mockGetLocalStorageItem,
    // Delegates to the SAME mocked getLocalStorageItem so the tests'
    // mockImplementation overrides flow through. Mirrors the real
    // implementation: array passthrough, wrong-type -> [].
    getLocalStorageList: vi.fn((key) => {
      const value = mockGetLocalStorageItem(key);
      return Array.isArray(value) ? value : [];
    }),
    setLocalStorageItem: vi.fn(),
  };
});

import { getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';

const mockSpells = [
  { index: 'fire-bolt', name: 'Fire Bolt', level: 0, school: 'Evocation', classes: [], casting_time: '1 action', ritual: false },
  { index: 'acid-splash', name: 'Acid Splash', level: 0, school: 'Conjuration', classes: [], casting_time: '1 action', ritual: false },
];

// UrlParamsProbe: the Spells.test.jsx "Reset clears the URL filter params"
// convention — the live router search params rendered beside the lane.
function UrlParamsProbe() {
  const [searchParams] = useSearchParams();
  return (
    <div data-testid="url-params">
      {[...searchParams.entries()].map(([key, value]) => `${key}=${value}`).join('&')}
    </div>
  );
}

// BackProbe: navigate(-1) is exactly what the browser Back button drives
// through the router — the MemoryRouter vehicle for walking the history
// stack the Reset push created.
function BackProbe() {
  const navigate = useNavigate();
  return (
    <button data-testid="back" onClick={() => navigate(-1)}>Back</button>
  );
}

const laneElement = (path) => (
  <MemoryRouter initialEntries={[path]}>
    <Spells />
    <UrlParamsProbe />
    <BackProbe />
  </MemoryRouter>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);

describe('Spells — Back navigation re-applies the URL filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocalStorageItem.mockImplementation(() => null);
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('Reset-from-deep-link then Back re-applies the URL filter (0 cards, empty state, input echo)', () => {
    render(laneElement('/spells?name=zzqxqq'));

    // Mount: the URL filter is applied — zero matches render the empty
    // state and the input echoes the param.
    expect(screen.getByLabelText('Name')).toHaveValue('zzqxqq');
    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();

    // Reset: defaults restored AND the stripped URL is pushed as a NEW
    // history entry (the Back target only exists because Reset created it).
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(urlParams().get('name')).toBeNull();

    // Back: the param-carrying entry returns ...
    fireEvent.click(screen.getByTestId('back'));
    expect(urlParams().get('name')).toBe('zzqxqq');

    // ... and the URL filter is RE-APPLIED to the lane state (pre-fix: the
    // UI kept the reset defaults — cards rendered with an empty #name while
    // the address bar asserted the filter, until a manual reload).
    expect(screen.getByLabelText('Name')).toHaveValue('zzqxqq');
    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    expect(screen.queryByTestId('spell-fire-bolt')).not.toBeInTheDocument();
    // The re-apply persists like any filter change — the URL is the lane's
    // filter source of truth and storage mirrors the UI.
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', expect.objectContaining({ name: 'zzqxqq' }));
  });

  it('re-applies under the 2024 version key too — the fix is version-agnostic', () => {
    mockRuleVersionState.ruleVersion = '2024';

    render(laneElement('/spells?name=zzqxqq'));
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    fireEvent.click(screen.getByTestId('back'));

    expect(screen.getByLabelText('Name')).toHaveValue('zzqxqq');
    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter2024', expect.objectContaining({ name: 'zzqxqq' }));
    // The 5e base key is never written under 2024.
    expect(setLocalStorageItem.mock.calls.every(([key]) => key !== 'spellFilter')).toBe(true);
  });

  // The hasFilterParams gate + searchParams-keyed deps: the typed-filter
  // path never carries URL params, so a typed edit after a deep link must
  // drive the list live — the stale URL param never wins over the typing.
  it('typing a name after a URL deep link updates the list live — the effect does not fight the typed path', () => {
    render(laneElement('/spells?name=zzqxqq'));
    expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'fire' } });

    expect(screen.getByLabelText('Name')).toHaveValue('fire');
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.queryByTestId('spell-acid-splash')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    // The typing persists like any filter change ...
    expect(setLocalStorageItem).toHaveBeenCalledWith('spellFilter', expect.objectContaining({ name: 'fire' }));
    // ... while the stale URL param stays put (typing never rewrites the URL,
    // and the re-apply effect never re-fires on an unchanged location).
    expect(urlParams().get('name')).toBe('zzqxqq');
  });

  // Idempotency lock for the equality bail-out: the mount load already
  // applied the URL filter, so the effect must not re-set state — a second
  // setFilter would re-run the save effect and double the mount write.
  it('a param-carrying mount applies the URL filter exactly once (equality bail-out — no churn)', () => {
    render(laneElement('/spells?name=zzqxqq'));

    const writes = setLocalStorageItem.mock.calls.filter(([key]) => key === 'spellFilter');
    expect(writes).toHaveLength(1); // the mount-time save effect, once
    expect(writes[0][1]).toEqual(expect.objectContaining({ name: 'zzqxqq' }));
  });
});