// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { act } from 'react';
import Conditions from './Conditions';
import { scrollIntoView } from '../../data/utils';

const useConditionsState = { data: [], loading: false };

vi.mock('../../data/dataService', () => ({
  useConditions: vi.fn(() => useConditionsState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

const mockUseRuleVersion = vi.fn(() => ({ ruleVersion: '5e' }));

vi.mock('../../context/RuleVersionContext', () => ({
  useRuleVersion: (...args) => mockUseRuleVersion(...args),
}));

vi.mock('./ConditionItem', () => ({
  default: vi.fn(({ condition, expand, onExpand }) => (
    // id + active class mirror the real ConditionItem card contract: the card
    // element carries id={condition.index} and toggles .active with expand —
    // the list wrapper must not duplicate the id (id-uniqueness regression
    // lock, docs/test-setup-playbook.md).
    <div id={condition?.index} className={expand ? 'card active' : 'card'} data-testid={`condition-${condition?.index}`}>
      <span>{condition?.name}</span>
      <button onClick={() => onExpand(!expand)}>Toggle</button>
    </div>
  )),
}));

describe('Conditions', () => {
  const mockConditions = [
    { index: 'blinded', name: 'Blinded', rules: '5e' },
    { index: 'charmed', name: 'Charmed', rules: '5e' },
    { index: 'exhaustion', name: 'Exhaustion', rules: '2024' },
  ];

  beforeEach(() => {
    useConditionsState.data = [];
    useConditionsState.loading = false;
    vi.clearAllMocks();
    // clearAllMocks keeps return values — re-pin the default so the 2024
    // override in the ruleVersion test can't leak into later tests.
    mockUseRuleVersion.mockReturnValue({ ruleVersion: '5e' });
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('shows loading message when loading', () => {
    useConditionsState.loading = true;
    renderWithRouter(<Conditions />);
    expect(screen.getByText('Loading conditions...')).toBeInTheDocument();
  });

  it('renders page header and description', async () => {
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    expect(screen.getByRole('heading', { name: 'Conditions' })).toBeInTheDocument();
    expect(screen.getByText(/A condition is a temporary game state/)).toBeInTheDocument();
  });

  it('renders only the conditions matching the current ruleVersion', async () => {
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    // ruleVersion '5e': matching conditions render, the 2024-only one is
    // filtered out (condition.rules && condition.rules !== ruleVersion).
    expect(screen.getByText('Blinded')).toBeInTheDocument();
    expect(screen.getByText('Charmed')).toBeInTheDocument();
    expect(screen.queryByText('Exhaustion')).not.toBeInTheDocument();
  });

  it('renders each condition index exactly once as a DOM id (card carries it; wrapper must not duplicate)', async () => {
    await act(async () => {
      useConditionsState.data = [{ index: 'blinded', name: 'Blinded' }, { index: 'charmed', name: 'Charmed' }];
      renderWithRouter(<Conditions />);
    });
    // Regression lock: the list wrapper and the inner ConditionItem card used
    // to share id=<index> (duplicate nested DOM ids — invalid HTML; the same
    // class d83b305 cleaned in spells/monsters/equipment). Only the card
    // carries the id now, so each index must appear exactly once — re-adding
    // a wrapper id flips the count to 2 and fails.
    expect(document.querySelectorAll('#blinded')).toHaveLength(1);
    expect(document.querySelectorAll('#charmed')).toHaveLength(1);
  });

  it('expand toggle writes the URL and activates the card; toggling off deactivates it', async () => {
    await act(async () => {
      useConditionsState.data = [{ index: 'blinded', name: 'Blinded' }];
      renderWithRouter(<Conditions />);
    });
    // Cross-lane-safe expansion read (docs/test-setup-playbook.md): find the
    // expanded card via .card.active and read the id OFF it — never
    // getElementById(index) + classList, which the wrapper id used to shadow.
    expect(document.querySelector('.card.active')).toBeNull();

    fireEvent.click(screen.getByText('Toggle'));
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('blinded');

    fireEvent.click(screen.getByText('Toggle'));
    expect(document.querySelector('.card.active')).toBeNull();
  });

  it('URL ?index parameter scrolls to the card and expands it on load', async () => {
    // Make requestAnimationFrame run its callback synchronously so the
    // scroll effect fires within the act() flush
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    await act(async () => {
      useConditionsState.data = mockConditions;
      render(
        <MemoryRouter initialEntries={['/conditions?index=blinded']}>
          <Conditions />
        </MemoryRouter>
      );
    });

    // scrollIntoView is mocked at module level (see vi.mock above); doMock
    // inside the test has no effect since the module is already loaded
    expect(scrollIntoView).toHaveBeenCalledWith('blinded');
    // The same URL param drives shownCard → expand={shownCard === index}.
    expect(document.querySelector('.card.active')?.id).toBe('blinded');
    rafSpy.mockRestore();
  });

  it('filters by ruleVersion 2024 and shows conditions without a rules property', async () => {
    mockUseRuleVersion.mockReturnValue({ ruleVersion: '2024' });
    await act(async () => {
      // 'daze' has no rules property — the falsy branch must default to shown.
      useConditionsState.data = [...mockConditions, { index: 'daze', name: 'Dazed' }];
      renderWithRouter(<Conditions />);
    });
    expect(screen.getByText('Exhaustion')).toBeInTheDocument();
    expect(screen.queryByText('Blinded')).not.toBeInTheDocument();
    expect(screen.getByText('Dazed')).toBeInTheDocument();
  });

  it('renders gracefully when conditions data is missing', async () => {
    await act(async () => {
      useConditionsState.data = null;
      renderWithRouter(<Conditions />);
    });
    // Optional chaining on the fetch result: header still renders, no cards,
    // no crash (the empty-array case hits the identical render path).
    expect(screen.getByRole('heading', { name: 'Conditions' })).toBeInTheDocument();
    expect(screen.queryByText('Blinded')).not.toBeInTheDocument();
  });
});