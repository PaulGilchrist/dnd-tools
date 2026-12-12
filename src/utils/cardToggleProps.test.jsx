import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { cardToggleProps } from './cardToggleProps';

// The shared keyboard-toggle contract (run-48 card-header pattern): every card
// lane spreads these props onto its header element, so the contract itself is
// locked here once — role/tabIndex/aria + Enter/Space keydown with
// preventDefault + the lane's toggle as onClick.

describe('cardToggleProps', () => {
    it('returns the full SpellCard header contract', () => {
        const onToggle = vi.fn();
        const props = cardToggleProps(false, onToggle);

        expect(props.role).toBe('button');
        expect(props.tabIndex).toBe(0);
        expect(props['aria-expanded']).toBe(false);
        expect(props.onClick).toBe(onToggle);
        expect(typeof props.onKeyDown).toBe('function');
    });

    it('aria-expanded tracks the expansion state', () => {
        expect(cardToggleProps(true, vi.fn())['aria-expanded']).toBe(true);
        expect(cardToggleProps(false, vi.fn())['aria-expanded']).toBe(false);
    });

    const Harness = ({ isExpanded, onToggle }) => (
        <div {...cardToggleProps(isExpanded, onToggle)}>toggle me</div>
    );

    it('Enter calls the toggle and prevents the default action', () => {
        const onToggle = vi.fn();
        render(<Harness isExpanded={false} onToggle={onToggle} />);

        const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
        screen.getByText('toggle me').dispatchEvent(event);

        expect(onToggle).toHaveBeenCalledTimes(1);
        expect(event.defaultPrevented).toBe(true);
    });

    it('Space calls the toggle and prevents the page scroll', () => {
        const onToggle = vi.fn();
        render(<Harness isExpanded onToggle={onToggle} />);

        const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
        screen.getByText('toggle me').dispatchEvent(event);

        expect(onToggle).toHaveBeenCalledTimes(1);
        expect(event.defaultPrevented).toBe(true);
    });

    it('forwards the triggering event to the toggle', () => {
        const onToggle = vi.fn();
        render(<Harness isExpanded={false} onToggle={onToggle} />);

        const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
        screen.getByText('toggle me').dispatchEvent(event);

        // React forwards a SyntheticEvent wrapping the native one — the lanes'
        // handlers only need its stopPropagation/key surface, never identity.
        expect(onToggle).toHaveBeenCalledTimes(1);
        const [forwarded] = onToggle.mock.calls[0];
        expect(forwarded.nativeEvent).toBe(event);
        expect(forwarded.key).toBe('Enter');
    });

    it('ignores other keys without preventing default', () => {
        const onToggle = vi.fn();
        render(<Harness isExpanded={false} onToggle={onToggle} />);
        const el = screen.getByText('toggle me');

        for (const key of ['a', 'Escape', 'ArrowDown', 'Tab']) {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            el.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(onToggle).not.toHaveBeenCalled();
    });

    it('click is the lane toggle itself (mouse contract preserved)', () => {
        const onToggle = vi.fn();
        render(<Harness isExpanded={false} onToggle={onToggle} />);

        fireEvent.click(screen.getByText('toggle me'));
        expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('spreads onto an element without clobbering sibling attributes', () => {
        render(
            <div>
                <div
                    className="card-header clickable"
                    id="waterdeep-header"
                    {...cardToggleProps(true, vi.fn())}
                >
                    Waterdeep
                </div>
            </div>
        );
        const header = document.getElementById('waterdeep-header');
        expect(header).toHaveClass('card-header', 'clickable');
        expect(header).toHaveAttribute('role', 'button');
        expect(header).toHaveAttribute('tabindex', '0');
        expect(header).toHaveAttribute('aria-expanded', 'true');
    });
});
