// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import RaceItem from './RaceItem';

// No htmlUtils mock: the real DOMPurify path is covered by utils/htmlUtils.test.js and the
// fixtures below use plain text that passes through unchanged (same reasoning as
// RaceComponents2024.test.jsx — mocking only hid the boundary). Subraces has its own test
// file, so it is mocked here to keep this unit focused on RaceItem's own contract.
vi.mock('./Subraces', () => ({
  default: vi.fn(({ subraces }) => (
    <div data-testid="subraces">{subraces?.length || 0} subraces</div>
  )),
}));

describe('RaceItem', () => {
  const mockRace = {
    index: 'hill-dwarf',
    name: 'Hill Dwarf',
    size: 'Medium',
    speed: 25,
    size_description: 'Medium sized',
    age: 'Can live up to 350 years',
    alignment: 'Usually lawful good',
    ability_bonuses: [
      { ability_score: 'CON', bonus: 2 },
      { ability_score: 'WIS', bonus: 1 },
    ],
    languages: ['Common', 'Dwarvish'],
    traits: [
      { index: 'darkvision', name: 'Darkvision', description: 'You can see in the dark.' },
    ],
    subraces: [{ index: 'hill-dwarf', name: 'Hill Dwarf' }],
    book: 'Player Handbook',
    page: 20,
  };

  it('renders null when no race is provided', () => {
    const { container } = render(<RaceItem race={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows name, size and speed while collapsed, and hides all detail sections', () => {
    render(<RaceItem race={mockRace} />);
    expect(screen.getByText('Hill Dwarf')).toBeInTheDocument();
    expect(screen.getByText(/Size: Medium, Speed: 25 feet/)).toBeInTheDocument();
    expect(screen.queryByText(/Ability Bonuses:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Languages/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Racial Traits/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('subraces')).not.toBeInTheDocument();
  });

  it('reports the desired expansion state to onExpand from either state', () => {
    const onExpand = vi.fn();
    const { rerender } = render(<RaceItem race={mockRace} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Hill Dwarf'));
    expect(onExpand).toHaveBeenCalledWith(true);

    // Expansion is controlled by the parent: re-render expanded, click again to collapse.
    rerender(<RaceItem race={mockRace} expand={true} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Hill Dwarf'));
    expect(onExpand).toHaveBeenCalledWith(false);
  });

  it('shows ability bonuses, age, alignment and size description with values when expanded', () => {
    render(<RaceItem race={mockRace} expand={true} />);
    expect(screen.getByText(/CON \+2/)).toBeInTheDocument();
    expect(screen.getByText(/WIS \+1/)).toBeInTheDocument();
    expect(screen.getByText(/Can live up to 350 years/)).toBeInTheDocument();
    expect(screen.getByText(/Usually lawful good/)).toBeInTheDocument();
    expect(screen.getByText(/Medium sized/)).toBeInTheDocument();
  });

  it('shows languages and racial traits when expanded', () => {
    render(<RaceItem race={mockRace} expand={true} />);
    expect(screen.getByText('Languages')).toBeInTheDocument();
    expect(screen.getByText('Common, Dwarvish')).toBeInTheDocument();
    expect(screen.getByText('Racial Traits')).toBeInTheDocument();
    expect(screen.getByText('Darkvision')).toBeInTheDocument();
    expect(screen.getByText('You can see in the dark.')).toBeInTheDocument();
  });

  it('renders subraces only when present, plus the source book reference', () => {
    const { unmount } = render(<RaceItem race={mockRace} expand={true} />);
    expect(screen.getByTestId('subraces')).toHaveTextContent('1 subraces');
    expect(screen.getByText(/Player Handbook/)).toBeInTheDocument();
    expect(screen.getByText(/page 20/)).toBeInTheDocument();

    unmount();
    render(<RaceItem race={{ ...mockRace, subraces: [] }} expand={true} />);
    expect(screen.queryByTestId('subraces')).not.toBeInTheDocument();
  });

  // Regression (F8 class, 2026-12-13 wave 1): onExpand is optional — the parent
  // notification must never throw when the prop is omitted. RaceItem is fully
  // controlled (isExpanded = expand prop — the rules-lane family shape shared
  // with AbilityScore/Feat/ConditionItem), so with the prop omitted both header
  // toggle paths (mouse click and the shared cardToggleProps keyboard contract)
  // are silent no-ops: the card stays collapsed and expansion remains
  // parent-driven. Pre-fix this threw TypeError: onExpand is not a function.
  it('does not throw on click or keyboard with no onExpand prop; card stays collapsed (controlled)', () => {
    render(<RaceItem race={mockRace} expand={false} />);
    const toggle = screen.getByText('Hill Dwarf').closest('[role="button"]');

    expect(() => fireEvent.click(toggle)).not.toThrow();
    expect(screen.queryByText(/Ability Bonuses:/)).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
    expect(screen.queryByText(/Ability Bonuses:/)).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});