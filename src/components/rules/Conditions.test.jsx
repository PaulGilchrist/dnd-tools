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
  default: vi.fn(({ condition, expand, onExpand, ruleVersion }) => (
    // id + active class mirror the real ConditionItem card contract: the card
    // element carries id={condition.index} and toggles .active with expand —
    // the list wrapper must not duplicate the id (id-uniqueness regression
    // lock, docs/test-setup-playbook.md).
    <div id={condition?.index} className={expand ? 'card active' : 'card'} data-testid={`condition-${condition?.index}`}>
      <span>{condition?.name}</span>
      <span data-testid="rule-version">{ruleVersion}</span>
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
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

  it('shows loading message when loading', () => {
    useConditionsState.loading = true;
    renderWithRouter(<Conditions />);
    expect(screen.getByText('Loading conditions...')).toBeInTheDocument();
  });

  it('renders page header', async () => {
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    expect(screen.getByText('Conditions')).toBeInTheDocument();
  });

  it('renders all conditions that match ruleVersion', async () => {
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    expect(screen.getByText('Blinded')).toBeInTheDocument();
    expect(screen.getByText('Charmed')).toBeInTheDocument();
  });

  it('filters out conditions that do not match ruleVersion', async () => {
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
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

  it('expands the toggled condition card — .card.active carries the condition index', async () => {
    await act(async () => {
      useConditionsState.data = [{ index: 'blinded', name: 'Blinded' }];
      renderWithRouter(<Conditions />);
    });
    fireEvent.click(screen.getByText('Toggle'));
    // Cross-lane-safe expansion read (docs/test-setup-playbook.md): find the
    // expanded card via .card.active and read the id OFF it — never
    // getElementById(index) + classList, which the wrapper id used to shadow.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('blinded');
  });

  it('passes ruleVersion to ConditionItem', async () => {
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    const ruleVersions = screen.getAllByTestId('rule-version');
    ruleVersions.forEach((el) => expect(el.textContent).toBe('5e'));
  });

  it('handles expand when ConditionItem toggles', async () => {
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    const toggleButtons = screen.getAllByText('Toggle');
    fireEvent.click(toggleButtons[0]);
    expect(screen.getAllByTestId('condition-blinded').length).toBeGreaterThan(0);
  });

  it('shows page description', async () => {
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    expect(screen.getByText(/A condition is a tempotary game state/)).toBeInTheDocument();
  });

  it('handles URL index parameter', async () => {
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
    rafSpy.mockRestore();
  });

  it('handles missing conditions data gracefully', async () => {
    await act(async () => {
      useConditionsState.data = null;
      renderWithRouter(<Conditions />);
    });
    // Should not crash, just render empty list
    expect(screen.getByText('Conditions')).toBeInTheDocument();
  });

  it('handles empty conditions array', async () => {
    await act(async () => {
      useConditionsState.data = [];
      renderWithRouter(<Conditions />);
    });
    expect(screen.getByText('Conditions')).toBeInTheDocument();
  });

  it('renders conditions without rules property (default to 5e)', async () => {
    const conditionsWithoutRules = [
      { index: 'blinded', name: 'Blinded' },
      { index: 'charmed', name: 'Charmed' },
    ];
    
    await act(async () => {
      useConditionsState.data = conditionsWithoutRules;
      renderWithRouter(<Conditions />);
    });
    
    expect(screen.getByText('Blinded')).toBeInTheDocument();
    expect(screen.getByText('Charmed')).toBeInTheDocument();
  });

  it('handles ruleVersion 2024', async () => {
    mockUseRuleVersion.mockReturnValue({ ruleVersion: '2024' });
    
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    
    // Should show Exhaustion (which has rules: '2024')
    expect(screen.getByText('Exhaustion')).toBeInTheDocument();
    // Should not show 5e conditions
    expect(screen.queryByText('Blinded')).not.toBeInTheDocument();
  });

  it('collapses card when expand is toggled off', async () => {
    mockUseRuleVersion.mockReturnValue({ ruleVersion: '5e' });
    
    await act(async () => {
      useConditionsState.data = mockConditions;
      renderWithRouter(<Conditions />);
    });
    
    const toggleButtons = screen.getAllByText('Toggle');
    // Expand
    fireEvent.click(toggleButtons[0]);
    // Collapse
    fireEvent.click(toggleButtons[0]);
    
    // Should still show the condition
    expect(screen.getByText('Blinded')).toBeInTheDocument();
  });
});
