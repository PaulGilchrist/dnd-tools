// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AbilityScore from './AbilityScore';

describe('AbilityScore', () => {
  const mockAbilityScore = {
    index: 'str',
    full_name: 'Strength',
    description: '<p>Strength measures bodily power.</p>',
    skills: ['Athletics'],
  };

  it('renders nothing when abilityScore is not provided', () => {
    const { container } = render(<AbilityScore abilityScore={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders the ability name and its skills', () => {
    render(<AbilityScore abilityScore={mockAbilityScore} />);
    expect(screen.getByText('Strength')).toBeInTheDocument();
    expect(screen.getByText(/Athletics/)).toBeInTheDocument();
  });

  it('omits the skills line when there are no skills', () => {
    render(<AbilityScore abilityScore={{ ...mockAbilityScore, skills: [] }} />);
    expect(screen.queryByText(/Athletics/)).not.toBeInTheDocument();
  });

  it('keeps the description hidden by default and shows it as HTML when expanded', () => {
    const { rerender } = render(<AbilityScore abilityScore={mockAbilityScore} />);
    expect(screen.queryByText('Strength measures bodily power.')).not.toBeInTheDocument();

    rerender(<AbilityScore abilityScore={mockAbilityScore} expand={true} />);
    // Real renderHtmlContent (DOMPurify) pipeline — <p> tags are kept as HTML, not escaped text.
    expect(screen.getByText('Strength measures bodily power.').closest('.card-body')).toBeInTheDocument();
  });

  it('calls onExpand(true) when the header is clicked while collapsed', () => {
    const onExpand = vi.fn();
    render(<AbilityScore abilityScore={mockAbilityScore} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Strength'));
    expect(onExpand).toHaveBeenCalledWith(true);
  });

  // Regression (run1#69): onExpand is optional — the parent notification
  // must never throw when the prop is omitted. AbilityScore is fully
  // controlled (isExpanded = expand prop — the rules-lane family shape shared
  // with Feat/ConditionItem/RaceItem), so with the prop omitted both header
  // toggle paths (mouse click and the shared cardToggleProps keyboard
  // contract) are silent no-ops: the card stays collapsed and expansion
  // remains parent-driven (covered above by the rerender test). Pre-fix this
  // threw TypeError: onExpand is not a function from toggleDetails.
  it('does not throw on click or keyboard with no onExpand prop; card stays collapsed (controlled)', () => {
    render(<AbilityScore abilityScore={mockAbilityScore} expand={false} />);
    const toggle = screen.getByText('Strength').closest('[role="button"]');

    expect(() => fireEvent.click(toggle)).not.toThrow();
    expect(screen.queryByText('Strength measures bodily power.')).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
    expect(screen.queryByText('Strength measures bodily power.')).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('exposes the card in the DOM under its index id, marked active only when expanded', () => {
    // Deep-link/scroll contract: getElementById(index) finds the expandable card
    // (d83b305 pattern — the id lives on the card, not a list wrapper).
    const collapsed = render(<AbilityScore abilityScore={mockAbilityScore} />);
    const collapsedCard = document.getElementById('str');
    expect(collapsedCard).not.toBeNull();
    expect(collapsedCard).toBe(collapsed.container.firstChild);
    expect(collapsedCard).not.toHaveClass('active');
    collapsed.unmount();

    const expanded = render(<AbilityScore abilityScore={mockAbilityScore} expand={true} />);
    const expandedCard = document.getElementById('str');
    expect(expandedCard).toBe(expanded.container.firstChild);
    expect(expandedCard).toHaveClass('active');
  });
});