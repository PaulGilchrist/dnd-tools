// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Spells from './Spells';

// Mutable state object so each test can set the fetch-failure shape. The
// error/retry fields mirror the real useDataCache return shape; tests that
// don't exercise the failure path leave error null (the lane renders normally).
const useVersionedDataState = { data: null, loading: false, error: null, retry: vi.fn() };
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
    <div id={spell?.index} data-testid={`spell-${spell?.index}`}>
      <span>{spell?.name}</span>
    </div>
  )),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
  // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
  // through; only the storage functions are replaced (playbook recipe).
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

// Regression: bug-data-fetch-failure-silent-empty-state — a failed spells
// data fetch rendered the filter-empty "No spells match your filters" +
// "Reset filters" state, actively misinforming the user (Reset cannot fix a
// missing dataset). The lane must show a distinct error state with a retry.
describe('Spells — data fetch failure', () => {
  const fetchFailure = new Error('HTTP error! status: 404');

  beforeEach(() => {
    vi.clearAllMocks();
    useVersionedDataState.data = null;
    useVersionedDataState.loading = false;
    useVersionedDataState.error = null;
    useVersionedDataState.retry = vi.fn();
    mockRuleVersionState.ruleVersion = '5e';
  });

  it('renders a distinct error state — NOT the misleading filter-empty state — when the data fetch fails', () => {
    useVersionedDataState.error = fetchFailure;

    render(<MemoryRouter><Spells /></MemoryRouter>);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Could not load spells');
    expect(alert).toHaveTextContent('Check your connection and try again.');
    // The regression: a failed fetch must not fall through to the
    // filter-empty state — "Reset filters" cannot fix a missing dataset.
    expect(screen.queryByText(/No spells match your filters/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
    // The filter form is hidden during the error state (same as loading) —
    // there is no data to filter.
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  });

  it('Try again triggers the data retry', () => {
    useVersionedDataState.error = fetchFailure;

    render(<MemoryRouter><Spells /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(useVersionedDataState.retry).toHaveBeenCalledTimes(1);
  });

  // Regression: bug-print-state-notice-buttons-leak — the error-state button
  // renders inside .state-message OUTSIDE any .card, so print.css's
  // .card-scoped hide rules never reached it and the interactive button
  // printed. The no-print utility class (print.css: body .no-print
  // { display: none }) is the lock; the message text still prints.
  it('marks the "Try again" button no-print so it stays out of print output', () => {
    useVersionedDataState.error = fetchFailure;

    render(<MemoryRouter><Spells /></MemoryRouter>);

    expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
  });
});