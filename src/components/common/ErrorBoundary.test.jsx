import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorBoundary from './ErrorBoundary';

const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

// importOriginal + selective override: keep the real module graph loadable,
// stub only the cache hook so no fetch is attempted.
vi.mock('../../data/dataService.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useDataCache: vi.fn(() => ({ data: null, loading: true, error: null })),
  };
});

import { useVersionedData } from '../../hooks/useVersionedData';

// Uses the REAL useVersionedData: with an unsupported rule version it throws
// the internal error (`Entity "spells" does not support rule version "..."`)
// that the boundary must never surface verbatim.
function VersionedSpellsChild() {
  const { loading } = useVersionedData('spells');
  return <div>Spells content ({loading ? 'loading' : 'loaded'})</div>;
}

function HappyChild() {
  return <div>Happy child content</div>;
}

let throwOnRender = true;
function FlakyChild() {
  if (throwOnRender) {
    throw new Error('Transient render boom');
  }
  return <div>Flaky child recovered</div>;
}

// Simulates the error React.lazy rethrows when a route chunk fails to load.
// The rejected payload is cached inside React.lazy, so a state-reset retry
// cannot recover it — the boundary must reload the page instead.
let lazyImportError = null;
function LazyChunkFailChild() {
  if (lazyImportError) {
    throw new TypeError(lazyImportError);
  }
  return <div>Lazy chunk child loaded</div>;
}

// Fresh element per render/rerender — rerendering with the SAME element
// reference makes React bail out and the mocked useRuleVersion change would
// never be picked up (playbook pitfall).
const boundaryElement = (child) => (<ErrorBoundary>{child}</ErrorBoundary>);

const rawVersionMessage = 'Entity "spells" does not support rule version "banana"';

describe('ErrorBoundary', () => {
  let errorSpy;

  beforeEach(() => {
    mockRuleVersionState.ruleVersion = '5e';
    throwOnRender = true;
    lazyImportError = null;
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
    // Undo any per-test location stub (the reload spy for chunk failures).
    vi.unstubAllGlobals();
  });

  it('renders children when no error has occurred', () => {
    render(boundaryElement(<HappyChild />));

    expect(screen.getByText('Happy child content')).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
  });

  it('shows friendly copy — never the raw internal message — for an unsupported rule version throw', () => {
    mockRuleVersionState.ruleVersion = 'banana';

    render(boundaryElement(<VersionedSpellsChild />));

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/rule version/i);
    expect(alert).toHaveTextContent(/5e or 2024/);
    // The raw internal string must NOT be displayed
    expect(screen.queryByText(rawVersionMessage)).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('does not support rule version');
    // Internal details go to the console instead
    const loggedInternals = errorSpy.mock.calls.some((call) =>
      call.some((arg) => arg instanceof Error && arg.message === rawVersionMessage)
    );
    expect(loggedInternals).toBe(true);
    // The "Try again" affordance is kept
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('resets the error state automatically when ruleVersion changes to a supported version', () => {
    mockRuleVersionState.ruleVersion = 'banana';

    const el = () => boundaryElement(<VersionedSpellsChild />);
    const { rerender } = render(el());
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();

    // Simulate the nav version toggle landing on a supported version.
    mockRuleVersionState.ruleVersion = '5e';
    rerender(el());

    // Recovery is automatic — no "Try again" click needed.
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.getByText(/Spells content/)).toBeInTheDocument();
  });

  it('shows generic friendly copy for a genuine render crash and "Try again" retries it', async () => {
    const user = userEvent.setup();
    // A genuine (non-import) crash retries in-page via state reset — reload
    // must NOT be triggered on this path (discriminating negative for the
    // chunk-failure reload below).
    const reloadMock = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload: reloadMock });

    render(boundaryElement(<FlakyChild />));

    // Valid rule version -> generic copy, raw error text still hidden
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/unexpected error/i);
    expect(screen.queryByText('Transient render boom')).not.toBeInTheDocument();
    expect(errorSpy).toHaveBeenCalled();

    throwOnRender = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByText('Flaky child recovered')).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
    expect(reloadMock).not.toHaveBeenCalled();
  });

  // One test per browser wording of the dynamic-import failure message
  // (Chromium / Firefox / the "Loading chunk" family).
  it.each([
    'Failed to fetch dynamically imported module: http://localhost/dnd-tools/src/components/spells/Spells.jsx',
    'error loading dynamically imported module: http://localhost/dnd-tools/src/components/spells/Spells.jsx',
    'Loading chunk 42 failed.',
  ])('reloads the page on "Try again" after a lazy-chunk import failure (%s)', async (message) => {
    const user = userEvent.setup();
    const reloadMock = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload: reloadMock });
    lazyImportError = message;

    render(boundaryElement(<LazyChunkFailChild />));

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    // The reload IS the retry: React.lazy's cached rejection cannot be
    // revived by a state reset, so the handler must reload the page.
    expect(reloadMock).toHaveBeenCalledTimes(1);
    // Error state is kept (no state reset) — the reload swaps the document.
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });

  it('keeps the error state when "Try again" is clicked while the rule version is still unsupported', async () => {
    const user = userEvent.setup();
    mockRuleVersionState.ruleVersion = 'banana';

    render(boundaryElement(<VersionedSpellsChild />));
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();

    // A bare "Try again" rethrows (unchanged contract) — the version switch
    // is the recovery path, and it stays friendly-copy.
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.queryByText(rawVersionMessage)).not.toBeInTheDocument();
  });

  // Regression: bug-print-state-notice-buttons-leak — the button renders
  // inside .state-message OUTSIDE any .card, so print.css's .card-scoped
  // hide rules (body .card button) never reached it and the interactive
  // button printed. The no-print utility class (print.css: body .no-print
  // { display: none }) is the lock; the message text still prints.
  it('marks the "Try again" button no-print so it stays out of print output', () => {
    render(boundaryElement(<FlakyChild />));

    expect(screen.getByRole('button', { name: 'Try again' })).toHaveClass('no-print');
  });
});