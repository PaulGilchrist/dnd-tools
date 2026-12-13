// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PlayerClass2024 from './PlayerClass2024';

// The container's job is wiring, not content: each child has its own test file
// (and the lane's urlSync suite drives the REAL tree end-to-end for the major
// selection), so children are mocked here as testid markers that echo back the
// props the container passes down.
vi.mock('./PlayerClass2024Header', () => ({
  default: ({ playerClass, onToggle }) => (
    <div data-testid="player-class-2024-header">
      <span>{playerClass?.name}</span>
      <button onClick={onToggle}>Toggle</button>
    </div>
  ),
}));

vi.mock('./PlayerClass2024CoreTraits', () => ({
  default: () => <div data-testid="core-traits"></div>,
}));

vi.mock('./PlayerClass2024LevelProgression', () => ({
  default: ({ shownLevel, onShowLevel }) => (
    <div data-testid="level-progression">
      <button onClick={() => onShowLevel(shownLevel)}>level-{shownLevel}</button>
    </div>
  ),
}));

vi.mock('./PlayerClass2024Majors', () => ({
  default: () => <div data-testid="majors"></div>,
}));

vi.mock('./PlayerClass2024Multiclassing', () => ({
  default: () => <div data-testid="multiclassing"></div>,
}));

// Sibling convention (PlayerClasses.urlSync.test.jsx): htmlUtils is mocked so the
// description path stays deterministic.
vi.mock('../../../../utils/htmlUtils', () => ({
  renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('PlayerClass2024', () => {
  // Field names mirror the live data shape — hit_point_die, not hit_die (see
  // PlayerClass2024CoreTraits.jsx), so the core-traits gate is genuinely exercised.
  const fighter = {
    index: 'fighter',
    name: 'Fighter',
    hit_point_die: 'd10',
    class_description: '<p>A paragon of martial might.</p>',
    class_levels: [{ level: 1, features: [] }],
    majors: [{ name: 'Champion', features: [] }],
    multiclassing: { requirements: [] },
  };

  it('renders nothing when playerClass is missing', () => {
    const { container } = render(<PlayerClass2024 playerClass={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders only the header while collapsed, tagged with the class index', () => {
    const { container } = render(
      <PlayerClass2024 playerClass={fighter} expand={false} onExpand={vi.fn()} />
    );
    expect(screen.getByTestId('player-class-2024-header')).toBeInTheDocument();
    // The DOM id is the deep-link anchor (PlayerClasses.deepLink.test.jsx).
    expect(container.firstChild).toHaveAttribute('id', 'fighter');
    expect(screen.queryByTestId('core-traits')).not.toBeInTheDocument();
    expect(screen.queryByTestId('majors')).not.toBeInTheDocument();
    expect(screen.queryByTestId('level-progression')).not.toBeInTheDocument();
    expect(screen.queryByTestId('multiclassing')).not.toBeInTheDocument();
  });

  it('renders the description and every populated section when expanded', () => {
    render(<PlayerClass2024 playerClass={fighter} expand={true} onExpand={vi.fn()} />);
    expect(screen.getByTestId('player-class-2024-header')).toBeInTheDocument();
    expect(screen.getByText('A paragon of martial might.')).toBeInTheDocument();
    expect(screen.getByTestId('core-traits')).toBeInTheDocument();
    expect(screen.getByTestId('majors')).toBeInTheDocument();
    expect(screen.getByTestId('level-progression')).toBeInTheDocument();
    expect(screen.getByTestId('multiclassing')).toBeInTheDocument();
  });

  it('calls onExpand exactly once with the inverted state on toggle', () => {
    // Regression lock: handleToggle used to fire onExpand twice.
    const onExpand = vi.fn();
    render(<PlayerClass2024 playerClass={fighter} expand={true} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Toggle'));
    expect(onExpand).toHaveBeenCalledOnce();
    expect(onExpand).toHaveBeenCalledWith(false);
  });

  // Regression (F8 class, 2026-12-13 wave 2): onExpand is optional — the parent
  // notification must never throw when the prop is omitted. PlayerClass2024 is the
  // dual-expansion bug doc's cited CLEAN CONTROL: fully controlled (isExpanded =
  // !!expand prop), so a prop-less toggle is a silent no-op — the card stays
  // collapsed and expansion remains parent-driven. Pre-fix this threw TypeError:
  // onExpand is not a function. The mocked header exposes the container's
  // handleToggle (the ONLY onExpand call site) via click; the keyboard path lives
  // in the real header's cardToggleProps wiring, locked by
  // PlayerClass2024Header.test.jsx ('toggles on click and on Enter') — both paths
  // converge on this same toggleDetails.
  it('does not throw on toggle with no onExpand prop; card stays collapsed (controlled)', () => {
    render(<PlayerClass2024 playerClass={fighter} expand={false} />);
    expect(() => fireEvent.click(screen.getByText('Toggle'))).not.toThrow();
    expect(screen.queryByTestId('core-traits')).not.toBeInTheDocument();
    expect(screen.queryByTestId('majors')).not.toBeInTheDocument();
    expect(screen.queryByTestId('level-progression')).not.toBeInTheDocument();
    expect(screen.queryByTestId('multiclassing')).not.toBeInTheDocument();
  });

  it('collapses the shown level when the same level is re-selected', () => {
    // The container owns shownLevel state; the level rows only invoke the callback.
    render(<PlayerClass2024 playerClass={fighter} expand={true} onExpand={vi.fn()} />);
    fireEvent.click(screen.getByText('level-1'));
    expect(screen.getByTestId('level-progression')).toHaveTextContent('level-0');
  });
});