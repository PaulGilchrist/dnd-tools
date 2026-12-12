import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import ConditionItem from './ConditionItem';
import { renderHtmlContent } from '../../utils/htmlUtils';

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

  it('renders condition name', () => {
    render(<ConditionItem condition={mockCondition} />);
    expect(screen.getByText('Blinded')).toBeInTheDocument();
  });

  it('is not expanded by default', () => {
    render(<ConditionItem condition={mockCondition} />);
    expect(screen.queryByText('A blinded creature cannot see.')).not.toBeInTheDocument();
  });

  it('expands when expand prop is true', () => {
    render(<ConditionItem condition={mockCondition} expand={true} />);
    expect(screen.getByText('A blinded creature cannot see.')).toBeInTheDocument();
  });

  it('toggles expansion when header is clicked', () => {
    const onExpand = vi.fn();
    render(<ConditionItem condition={mockCondition} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Blinded'));
    expect(onExpand).toHaveBeenCalledWith(true);
  });

  it('collapses when clicked again', () => {
    const onExpand = vi.fn();
    render(<ConditionItem condition={mockCondition} expand={true} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('Blinded'));
    expect(onExpand).toHaveBeenCalledWith(false);
  });

  it('renders description html content', () => {
    render(<ConditionItem condition={mockCondition} expand={true} />);
    expect(renderHtmlContent).toHaveBeenCalledWith('<p>A blinded creature cannot see.</p>');
  });

  it('handles condition without desc', () => {
    const conditionNoDesc = { index: 'charmed', name: 'Charmed' };
    render(<ConditionItem condition={conditionNoDesc} expand={true} />);
    expect(screen.getByText('Charmed')).toBeInTheDocument();
  });

  // Keyboard-toggle contract (run-48 backlog fix): the whole-header variant of
  // the shared cardToggleProps pattern on the simplest lane.
  describe('keyboard toggle contract', () => {
    const header = () => screen.getByText('Blinded').closest('[role="button"]');

    const pressKey = (key) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      // act()-wrapped: React 19 does not flush state updates outside act.
      act(() => {
        header().dispatchEvent(event);
      });
      return event;
    };

    it('header is a focusable button with aria-expanded tracking the expand prop', () => {
      const { rerender } = render(<ConditionItem condition={mockCondition} expand={false} />);
      expect(header()).toHaveAttribute('role', 'button');
      expect(header()).toHaveAttribute('tabindex', '0');
      expect(header()).toHaveAttribute('aria-expanded', 'false');

      rerender(<ConditionItem condition={mockCondition} expand={true} />);
      expect(header()).toHaveAttribute('aria-expanded', 'true');
    });

    it('Enter toggles expansion (onExpand with the inverted state)', () => {
      const onExpand = vi.fn();
      render(<ConditionItem condition={mockCondition} expand={false} onExpand={onExpand} />);

      pressKey('Enter');

      expect(onExpand).toHaveBeenCalledWith(true);
    });

    it('Space toggles too and prevents the page scroll', () => {
      const onExpand = vi.fn();
      render(<ConditionItem condition={mockCondition} expand={true} onExpand={onExpand} />);

      const event = pressKey(' ');

      expect(event.defaultPrevented).toBe(true);
      expect(onExpand).toHaveBeenCalledWith(false);
    });

    it('other keys are inert', () => {
      const onExpand = vi.fn();
      render(<ConditionItem condition={mockCondition} expand={false} onExpand={onExpand} />);

      const event = pressKey('Escape');

      expect(event.defaultPrevented).toBe(false);
      expect(onExpand).not.toHaveBeenCalled();
    });
  });
});
