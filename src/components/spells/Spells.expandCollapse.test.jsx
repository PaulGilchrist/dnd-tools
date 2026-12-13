// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import Spells from './Spells';

// ?index= expand/collapse URL merge contract (2026-12-12 run-60 backlog):
// the lane's expandCard writes through the shared cardIndexParams updater —
// expand MERGES ?index= into the existing params (a share-link filter
// survives the expand, and the URL-derived shownCard re-expands the card)
// and collapse strips ONLY ?index= (the filter params remain; an index-only
// collapse lands on a clean URL). The old setSearchParams({ index }) /
// setSearchParams({}) writes replaced the whole query string, dropping the
// active filter from the address bar.
// The updater itself is unit-tested in utils/cardIndexParams.test.js; these
// tests cover the SPELLS LANE wiring (click -> setSearchParams -> URL ->
// shownCard -> expand prop). Mock setup mirrors Spells.backNavFilter.test.jsx
// (closest sibling: same mock set + UrlParamsProbe convention).
const useVersionedDataState = { data: [], loading: false };
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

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

// Spell card mock with the expand-button convention (MagicItems.test.jsx
// shape): the buttons drive the lane's onExpand(expanded) toggle directly,
// and the expand prop is rendered so the URL-derived expansion state is
// observable (Spell prop forwarding is Spell.test.jsx's job — not repeated).
vi.mock('./Spell', () => ({
  default: vi.fn(({ spell, expand, onExpand }) => (
    <div id={spell?.index} data-testid={`spell-${spell?.index}`}>
      <span>{spell?.name}</span>
      <span data-testid={`expand-prop-${spell?.index}`}>{String(expand)}</span>
      <button data-testid={`expand-${spell?.index}`} onClick={() => onExpand(true)}>Expand</button>
      <button data-testid={`collapse-${spell?.index}`} onClick={() => onExpand(false)}>Collapse</button>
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

const laneElement = (path) => (
  <MemoryRouter initialEntries={[path]}>
    <Spells />
    <UrlParamsProbe />
  </MemoryRouter>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);

describe('Spells — expand/collapse ?index= merge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useVersionedDataState.data = mockSpells;
    useVersionedDataState.loading = false;
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('expand MERGES ?index= into the existing filter params and re-expands the card', () => {
    render(laneElement('/spells?name=fire'));

    // The share-link filter renders its match, initially collapsed ...
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('expand-prop-fire-bolt')).toHaveTextContent('false');
    fireEvent.click(screen.getByTestId('expand-fire-bolt'));

    // ... the new ?index= merges alongside the filter, the card stays
    // rendered, and the URL-derived expand prop round-trips back true.
    expect(urlParams().toString()).toBe('name=fire&index=fire-bolt');
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('expand-prop-fire-bolt')).toHaveTextContent('true');
  });

  it.each([
    ['the filter params remain', '/spells?name=fire&index=fire-bolt', 'name=fire'],
    ['an index-only collapse lands clean', '/spells?index=fire-bolt', ''],
  ])('collapse strips ONLY ?index= — %s', (_label, path, expectedParams) => {
    render(laneElement(path));

    fireEvent.click(screen.getByTestId('collapse-fire-bolt'));

    // Exact param set (no stray query, no leftover empty params), the
    // card stays rendered, and the expansion prop round-trips back false.
    expect(urlParams().toString()).toBe(expectedParams);
    expect(screen.getByTestId('spell-fire-bolt')).toBeInTheDocument();
    expect(screen.getByTestId('expand-prop-fire-bolt')).toHaveTextContent('false');
  });
});