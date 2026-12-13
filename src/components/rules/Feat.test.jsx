// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Feat from './Feat';

describe('Feat', () => {
  const mockFeat = {
    index: 'alert',
    name: 'Alert',
    description: ['You are never surprised while you are conscious.', 'Gain advantage on the first turn of combat.'],
    prerequisite: 'Dexterity 13 or higher',
    benefits: ['You gain a +5 bonus to initiative.'],
  };

  it('renders nothing when feat is null', () => {
    const { container } = render(<Feat feat={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows only the name while collapsed, hiding body details', () => {
    render(<Feat feat={mockFeat} />);
    expect(screen.getByText('Alert')).toBeInTheDocument();
    expect(screen.queryByText(mockFeat.description[0])).not.toBeInTheDocument();
    expect(screen.queryByText(/Prerequisite/)).not.toBeInTheDocument();
  });

  it('expanded card shows prerequisite, every description paragraph, and benefits', () => {
    render(<Feat feat={mockFeat} expand={true} />);
    expect(screen.getByText(/Prerequisite/)).toBeInTheDocument();
    expect(screen.getByText(/Dexterity 13 or higher/)).toBeInTheDocument();
    mockFeat.description.forEach((desc) => {
      expect(screen.getByText(desc)).toBeInTheDocument();
    });
    expect(screen.getByText('You gain a +5 bonus to initiative.')).toBeInTheDocument();
  });

  it('omits the prerequisite section when the feat has no prerequisite', () => {
    const featNoPrereq = { ...mockFeat, prerequisite: undefined };
    render(<Feat feat={featNoPrereq} expand={true} />);
    expect(screen.queryByText(/Prerequisite/)).not.toBeInTheDocument();
    // Body still renders with the rest of the content.
    expect(screen.getByText(mockFeat.description[0])).toBeInTheDocument();
  });

  it('clicking the header requests expansion via onExpand', () => {
    const onExpand = vi.fn();
    render(<Feat feat={mockFeat} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Alert'));
    expect(onExpand).toHaveBeenCalledWith(true);
  });

  // Regression (F8 class, 2026-12-13 wave 1): onExpand is optional — the parent
  // notification must never throw when the prop is omitted. Feat is fully
  // controlled (isExpanded = expand prop — the rules-lane family shape shared
  // with AbilityScore/ConditionItem/RaceItem), so with the prop omitted both
  // header toggle paths (mouse click and the shared cardToggleProps keyboard
  // contract) are silent no-ops: the card stays collapsed and expansion remains
  // parent-driven. Pre-fix this threw TypeError: onExpand is not a function.
  it('does not throw on click or keyboard with no onExpand prop; card stays collapsed (controlled)', () => {
    render(<Feat feat={mockFeat} expand={false} />);
    const toggle = screen.getByText('Alert').closest('[role="button"]');

    expect(() => fireEvent.click(toggle)).not.toThrow();
    expect(screen.queryByText(mockFeat.description[0])).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
    expect(screen.queryByText(mockFeat.description[0])).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});