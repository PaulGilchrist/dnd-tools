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
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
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
});