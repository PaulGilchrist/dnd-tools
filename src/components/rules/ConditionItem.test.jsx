// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import ConditionItem from './ConditionItem';
import { renderHtmlContent } from '../../utils/htmlUtils';

// Pass-through html pipeline: keeps dangerouslySetInnerHTML observable as DOM
// text without coupling this test to DOMPurify (covered in htmlUtils.test.js).
vi.mock('../../utils/htmlUtils', () => ({
  renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('ConditionItem', () => {
  const mockCondition = {
    index: 'blinded',
    name: 'Blinded',
    description: '<p>A blinded creature cannot see.</p>',
  };

  it('returns null when condition is not provided', () => {
    const { container } = render(<ConditionItem condition={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders the condition name collapsed by default', () => {
    render(<ConditionItem condition={mockCondition} />);
    expect(screen.getByText('Blinded')).toBeInTheDocument();
    expect(screen.queryByText('A blinded creature cannot see.')).not.toBeInTheDocument();
  });

  it('expands to show the description rendered through the html pipeline', () => {
    render(<ConditionItem condition={mockCondition} expand={true} />);
    expect(screen.getByText('A blinded creature cannot see.')).toBeInTheDocument();
    // Composition contract: the description text goes through renderHtmlContent.
    expect(renderHtmlContent).toHaveBeenCalledWith('<p>A blinded creature cannot see.</p>');
  });

  it('header click reports the inverted state as a boolean, never the event', () => {
    // The shared cardToggleProps forwards the triggering event to its toggle;
    // this lane must convert it back to a boolean for the parent (controlled
    // component — onExpand drives the next render).
    const onExpand = vi.fn();
    const { rerender } = render(<ConditionItem condition={mockCondition} expand={false} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Blinded'));
    expect(onExpand).toHaveBeenCalledWith(true);

    rerender(<ConditionItem condition={mockCondition} expand={true} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Blinded'));
    expect(onExpand).toHaveBeenCalledWith(false);
  });

  it('renders a condition without a description', () => {
    render(<ConditionItem condition={{ index: 'charmed', name: 'Charmed' }} expand={true} />);
    expect(screen.getByText('Charmed')).toBeInTheDocument();
  });

  it('keyboard toggle contract: header owns the toggle and Enter reports the inverted state', () => {
    // cardToggleProps itself is locked in utils/cardToggleProps.test.jsx; this
    // verifies the wiring: ConditionItem's whole-header variant spreads it, and
    // the keydown path reports a boolean (not the forwarded event).
    const onExpand = vi.fn();
    render(<ConditionItem condition={mockCondition} expand={false} onExpand={onExpand} />);

    const header = screen.getByText('Blinded').closest('[role="button"]');
    expect(header).toHaveAttribute('tabindex', '0');
    expect(header).toHaveAttribute('aria-expanded', 'false');

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    // act()-wrapped: React 19 does not flush state updates outside act.
    act(() => {
      header.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(true);
    expect(onExpand).toHaveBeenCalledWith(true);
  });

  // Regression (F8 class, 2026-12-13 wave 1): onExpand is optional — the parent
  // notification must never throw when the prop is omitted. ConditionItem is
  // fully controlled (isExpanded = expand prop — the rules-lane family shape
  // shared with AbilityScore/Feat/RaceItem), so with the prop omitted both
  // header toggle paths (mouse click and the shared cardToggleProps keyboard
  // contract) are silent no-ops: the card stays collapsed and expansion remains
  // parent-driven. Pre-fix this threw TypeError: onExpand is not a function.
  it('does not throw on click or keyboard with no onExpand prop; card stays collapsed (controlled)', () => {
    render(<ConditionItem condition={mockCondition} expand={false} />);
    const toggle = screen.getByText('Blinded').closest('[role="button"]');

    expect(() => fireEvent.click(toggle)).not.toThrow();
    expect(screen.queryByText('A blinded creature cannot see.')).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
    expect(screen.queryByText('A blinded creature cannot see.')).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});